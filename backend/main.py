import json
from pathlib import Path
import pandas as pd
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, UploadFile
from fastapi.staticfiles import StaticFiles
from google import genai
from PIL import Image, ImageOps
from pydantic import BaseModel

load_dotenv(Path(__file__).with_name(".env"))
SAVE, PHOTOS = Path("data.json"), Path("photos")
PHOTOS.mkdir(exist_ok=True)
LABELS = ["Normal wear", "Damage", "Maintenance"]
sheet = pd.read_excel("Project_2_sample_data.xlsx", sheet_name="Move-in").astype(object)
sheet = sheet.where(sheet.notna(), None)
data = json.loads(SAVE.read_text()) if SAVE.exists() else {}
app = FastAPI()
app.mount("/photos", StaticFiles(directory=PHOTOS), name="photos")

def save():
    SAVE.write_text(json.dumps(data, indent=2))

@app.get("/api/items")
def items():
    out = []
    for _, r in sheet.iterrows():
        i = int(r["Item"])
        rec = data.get(str(i), {})
        before = None if r["Rating (1 to 5)"] is None else int(r["Rating (1 to 5)"])
        after = rec.get("rating")
        if before is None or not after:
            status = "Can't compare"
        else:
            status = "Worsened" if after < before else "Improved" if after > before else "Same"
        photos = {w: f"/photos/{p.name}?v={p.stat().st_mtime_ns}" if (p := PHOTOS / f"{i}_{w}.jpg").exists() else None
                  for w in ("in", "out")}
        out.append(dict(rec, id=i, room=r["Room"], name=r["What to check"], age=r["Age at move-in"],
                        before=before, inNote=r["Note"], status=status, photos=photos))
    return out

class Entry(BaseModel):
    rating: int | None = None  # 0 means not checked
    note: str = ""

@app.put("/api/items/{i}")
def record(i: int, e: Entry):
    if e.rating is None and not e.note.strip():
        data.pop(str(i), None)
        save()
        return
    old = data.get(str(i), {})
    if (old.get("rating"), old.get("note")) != (e.rating, e.note):
        data[str(i)] = {"rating": e.rating, "note": e.note}  # clears old labels
        save()

class Label(BaseModel):
    label: str

@app.put("/api/items/{i}/label")
def label(i: int, body: Label):
    if body.label not in LABELS or str(i) not in data:
        raise HTTPException(400, "Invalid label")
    data[str(i)]["final"] = body.label
    save()

@app.post("/api/items/{i}/photo/{when}")
def photo(i: int, when: str, file: UploadFile):
    if when not in ("in", "out"):
        raise HTTPException(400, "Invalid photo type")
    img = ImageOps.exif_transpose(Image.open(file.file)).convert("RGB")
    img.thumbnail((1000, 1000))
    img.save(PHOTOS / f"{i}_{when}.jpg")  # drops location data

class Done(BaseModel):
    done: bool

@app.put("/api/items/{i}/done")
def done(i: int, body: Done):
    if str(i) not in data:
        raise HTTPException(400, "Item not recorded")
    data[str(i)]["done"] = body.done
    save()

class Speech(BaseModel):
    text: str

def ask(prompt):
    client = genai.Client()
    for model in ("gemini-3.8-flash", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite"):
        try:
            return client.models.generate_content(model=model, contents=prompt).text
        except Exception as err:
            print(model, "failed:", err)
    raise RuntimeError("All models failed")

@app.post("/api/voice")
def voice(body: Speech):
    prompt = ("Turn this spoken inspection remark into JSON {rating, note}. rating: 5 excellent, 4 good, 3 fair, "
              "2 poor, 1 unsafe, or null if the condition is not clear. note: a proper sentence without filler words, adding nothing that was not said. "
              "Reply with only the JSON. Remark: " + json.dumps(body.text))
    try:
        text = ask(prompt)
        out = json.loads(text[text.find("{"):text.rfind("}") + 1])
        rating = out.get("rating")
        return {"rating": rating if rating in (1, 2, 3, 4, 5) else None, "note": str(out.get("note") or body.text)}
    except Exception as err:
        print("AI error:", err)
        raise HTTPException(502, "AI unavailable")

@app.delete("/api/items/{i}/photo/{when}")
def remove_photo(i: int, when: str):
    if when not in ("in", "out"):
        raise HTTPException(400, "Invalid photo type")
    (PHOTOS / f"{i}_{when}.jpg").unlink(missing_ok=True)

@app.post("/api/suggest")
def suggest():
    todo = [x for x in items() if x["status"] == "Worsened" and not x.get("ai") and not x.get("unclear")]
    if not todo:
        return
    facts = [{k: x.get(k) for k in ("id", "room", "name", "age", "before", "rating", "inNote", "note")} for x in todo]
    prompt = ("Apartment inspected at move-in 2024-09-01 and move-out 2026-12-15. 5 is excellent, 1 unsafe. "
              "Label each item. Normal wear: everyday use or age. Damage: caused by the tenant beyond everyday use. "
              "Maintenance: something the landlord needs to fix. Use only these facts; if the cause is unclear set check true. "
              "No costs or legal advice. Reply only with a JSON array of {id, label, reason (one sentence), check, urgent}. urgent is true only for a safety risk or active leak. "
              + json.dumps(facts))

    prompt += (" Also include relevant (true/false) for each. Set it to false only if the move-out note is clearly "
               "about something else or is meaningless. An empty note is relevant.")
    try:
        text = ask(prompt)
        for s in json.loads(text[text.find("["):text.rfind("]") + 1]):
            if s.get("relevant") is False and str(s["id"]) in data:
                data[str(s["id"])].update(unclear=True, reason="The note doesn't seem to match this item. Please check it.")
                continue
            if s["label"] in LABELS and str(s["id"]) in data:
                data[str(s["id"])].update(ai=s["label"], reason=s["reason"], check=s["check"], urgent=s.get("urgent") is True)
    except Exception as err:
        print("AI error:", err)
        raise HTTPException(502, "AI unavailable")
    save()

@app.post("/api/items/{i}/compare")
def compare_photos(i: int):
    try:
        images = [Image.open(PHOTOS / f"{i}_{w}.jpg") for w in ("in", "out")]
        prompt = "Photo 1 is move-in, photo 2 is move-out. In 2 short sentences, describe the visible differences and where they are, then what to check in person. Do not decide the cause."        
        reply = genai.Client()
        return {"text": reply.models.generate_content(model="gemini-3.5-flash-lite", contents=[prompt, *images]).text}
    except Exception as err:
        print("AI error:", err)
        raise HTTPException(502, "AI unavailable")