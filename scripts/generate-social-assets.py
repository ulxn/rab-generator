from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "public" / "assets"
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
FONT_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"

img = Image.new("RGB", (1200, 630), "#f4f6f6")
draw = ImageDraw.Draw(img)
draw.rounded_rectangle((72, 68, 1128, 562), radius=32, fill="white", outline="#dfe7e7", width=3)
draw.text((138, 151), "RABTOR", font=ImageFont.truetype(FONT_BOLD, 72), fill="#1c292e")
draw.text((142, 242), "Rencana Anggaran Perjalanan Dinas", font=ImageFont.truetype(FONT_BOLD, 36), fill="#1f6552")
draw.text((142, 360), "Tujuan, durasi, dan peserta.", font=ImageFont.truetype(FONT, 30), fill="#5b6d71")
draw.text((142, 407), "Rincian biaya dalam satu lembar kerja.", font=ImageFont.truetype(FONT, 30), fill="#5b6d71")
draw.text((142, 492), "SBM TA 2027 · PMK 54/2026 · KMK 296/2026", font=ImageFont.truetype(FONT, 24), fill="#1f6552")
draw.rounded_rectangle((142, 470, 372, 475), radius=3, fill="#1f6552")
img.quantize(colors=64, method=Image.Quantize.MAXCOVERAGE).save(ASSETS / "social-preview.png", optimize=True)
print("Generated social-preview.png")
