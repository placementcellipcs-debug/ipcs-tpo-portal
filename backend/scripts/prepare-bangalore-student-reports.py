"""Extract Bangalore course roster details and day marks from the supplied PDFs.

Requires pdfplumber in the local Python environment. The generated JSON contains
student personal data; keep it local and pass it directly to the MySQL importer.
"""
from __future__ import annotations

import argparse
import calendar
import json
import re
from pathlib import Path

import pdfplumber

COURSE_LAYOUTS = {
    "BMS_&_CCTV": {
        "course": "BMS & CCTV",
        "bins": [(50, 60, "serial"), (60, 84, "roll"), (84, 109, "name"), (109, 129, "phone"),
                 (129, 156, "subCourse"), (294, 318, "joiningDate")],
    },
    "Digital_Marketing": {
        "course": "Digital Marketing",
        "bins": [(50, 60, "serial"), (60, 78, "roll"), (78, 103, "name"), (103, 124, "phone"),
                 (124, 136, "subCourse"), (267, 292, "joiningDate")],
    },
    "Embedded_&_IoT": {
        "course": "Embedded and IoT",
        "bins": [(50, 58, "serial"), (58, 80, "roll"), (80, 95.5, "name"), (95.5, 113, "phone"),
                 (113, 124, "subCourse"), (240, 260, "joiningDate")],
    },
    "Industrial_Automation": {
        "course": "Industrial Automation",
        "bins": [(50, 60, "serial"), (60, 85, "roll"), (85, 109, "name"), (109, 130.5, "phone"),
                 (130.5, 146, "subCourse"), (292, 316, "joiningDate")],
    },
    "Information_Technology": {
        "course": "Information Technology (IT)",
        "bins": [(50, 60, "serial"), (60, 82, "roll"), (82, 110.5, "name"), (110.5, 136, "phone"),
                 (136, 167, "subCourse"), (280, 303, "joiningDate")],
    },
}
COURSE_CODES = {
    "BMS_&_CCTV": "BMS & CCTV",
    "Digital_Marketing": "Digital Marketing",
    "Embedded_&_IoT": "Embedded and IoT",
    "Industrial_Automation": "Industrial Automation",
    "Information_Technology": "Information Technology (IT)",
}
VALID_MARKS = {"P", "A", "H", "HH", "S", "X", "AA"}


def text_words_by_line(words):
    lines = []
    for word in sorted(words, key=lambda item: (item["top"], item["x0"])):
        if not lines or abs(lines[-1][0]["top"] - word["top"]) > 1.4:
            lines.append([word])
        else:
            lines[-1].append(word)
    return lines


def read_course_roster(folder: Path):
    records = []
    for filename, layout in COURSE_LAYOUTS.items():
        pdf_path = folder / f"Bangalore_Student_Details_&_Reports - {filename}.pdf"
        with pdfplumber.open(pdf_path) as pdf:
            for page in pdf.pages:
                words = [word for word in page.extract_words(x_tolerance=2, y_tolerance=3)
                         if word["top"] > 80 and word["x0"] < 340]
                for line in text_words_by_line(words):
                    cells = {key: [] for _, _, key in layout["bins"]}
                    seen = set()
                    for word in line:
                        identity = (round(word["x0"], 1), round(word["top"], 1), word["text"])
                        if identity in seen:
                            continue
                        seen.add(identity)
                        for left, right, key in layout["bins"]:
                            if left <= word["x0"] < right:
                                cells[key].append(word["text"])
                                break
                    if not re.fullmatch(r"\d{1,3}", " ".join(cells["serial"]).strip()):
                        continue
                    record = {key: " ".join(values).replace(" ,", ",").strip() for key, values in cells.items()}
                    roll_tokens = [value for value in record.get("roll", "").split() if re.fullmatch(r"[A-Za-z]*\d+[A-Za-z]*", value)]
                    record["roll"] = roll_tokens[-1] if roll_tokens else ""
                    phone_digits = re.sub(r"\D", "", record.get("phone", ""))
                    record["phone"] = phone_digits[-10:] if len(phone_digits) >= 10 else ""
                    if not (record.get("roll") or record.get("phone")) or not record.get("name"):
                        continue
                    date_match = re.match(r"(\d{1,2}\s+[A-Za-z]+,\s+\d{4})", record.get("joiningDate", ""))
                    record["joiningDate"] = date_match.group(1) if date_match else ""
                    record.update({"branch": "Bangalore", "courseFamily": layout["course"]})
                    records.append(record)
    return records


def read_master_attendance(folder: Path):
    pdf_path = folder / "Bangalore_Student_Details_&_Reports - Master_Attendance_Database.pdf"
    records = []
    with pdfplumber.open(pdf_path) as pdf:
        for page in pdf.pages:
            tables = page.extract_tables()
            if not tables:
                continue
            for row in tables[0][2:]:
                if not row or len(row) < 38:
                    continue
                month_match = re.fullmatch(r"([A-Za-z]+)\s+(\d{4})", str(row[0] or "").strip())
                roll = str(row[1] or "").strip()
                name = " ".join(str(row[2] or "").split())
                if not month_match or not roll or not name:
                    continue
                month = list(calendar.month_name).index(month_match.group(1).title())
                year = int(month_match.group(2))
                days = calendar.monthrange(year, month)[1]
                marks = [str(row[6 + day] or "").strip().upper() for day in range(1, days + 1)]
                marks = [mark if mark in VALID_MARKS else "" for mark in marks]
                course_code = str(row[3] or "").strip()
                records.append({
                    "month": f"{year:04d}-{month:02d}",
                    "roll": roll,
                    "name": name,
                    "courseFamily": COURSE_CODES.get(course_code, course_code.replace("_", " ")),
                    "subCourse": " ".join(str(row[4] or "").split()),
                    "batch": " ".join(str(row[5] or "").split()),
                    "duration": " ".join(str(row[6] or "").split()),
                    "marks": marks,
                })
    return records


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("input_dir", type=Path, help="Folder containing the six Bangalore PDF reports")
    parser.add_argument("output_json", type=Path, help="Local JSON file to create for the MySQL importer")
    args = parser.parse_args()
    result = {"roster": read_course_roster(args.input_dir), "attendance": read_master_attendance(args.input_dir)}
    args.output_json.parent.mkdir(parents=True, exist_ok=True)
    args.output_json.write_text(json.dumps(result, ensure_ascii=False), encoding="utf-8")
    marked = sum(bool(mark) for record in result["attendance"] for mark in record["marks"])
    print(f"Prepared {len(result['roster'])} identifiable roster rows, {len(result['attendance'])} student-month rows, and {marked} attendance marks.")


if __name__ == "__main__":
    main()
