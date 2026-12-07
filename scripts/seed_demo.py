#!/usr/bin/env python3
"""Fill a fresh Jaldhara CRM with demo data through the API (also a smoke test).

Usage: python3 scripts/seed_demo.py http://localhost:8080/api/index.php admin admin123
"""
import json
import sys
import urllib.request
from datetime import date, timedelta

BASE, USER, PW = (sys.argv[1:4] + [None, "admin", "admin123"][len(sys.argv) - 1:])[:3]
TOKEN = None


def call(method, path, body=None):
    req = urllib.request.Request(BASE.rstrip("/") + path, method=method,
                                 data=json.dumps(body).encode() if body is not None else None,
                                 headers={"Content-Type": "application/json", **({"Authorization": "Bearer " + TOKEN} if TOKEN else {})})
    try:
        with urllib.request.urlopen(req) as r:
            return json.loads(r.read() or b"{}")
    except urllib.error.HTTPError as e:
        raise SystemExit(f"{method} {path} -> {e.code}: {e.read().decode()}")


def d(days_ago):
    return (date.today() - timedelta(days=days_ago)).isoformat()


TOKEN = call("POST", "/auth/login", {"username": USER, "password": PW})["token"]

items = {}
for name, unit, hsn, gst, stock, mn, buy, sell, svc in [
    ('Borewell drilling 6.5"', "ft", "998719", 18, 0, 0, 0, 95, 1),
    ("Submersible pump 1 HP", "pc", "8413", 18, 6, 3, 11800, 14500, 0),
    ("Submersible pump 1.5 HP", "pc", "8413", 18, 4, 2, 14200, 17500, 0),
    ("Submersible pump 2 HP", "pc", "8413", 18, 3, 4, 17900, 21500, 0),
    ("Submersible cable 4 sq mm", "m", "8544", 18, 1240, 300, 98, 120, 0),
    ("Submersible cable 2.5 sq mm", "m", "8544", 18, 800, 300, 72, 90, 0),
    ('PVC casing pipe 7"', "ft", "3917", 18, 620, 200, 290, 350, 0),
    ('Column pipe 1.25"', "pc", "3917", 18, 85, 40, 640, 780, 0),
    ("Column pipe, panel & fitting", "set", "8481", 18, 12, 5, 10500, 13000, 0),
    ("Service wire", "coil", "8544", 18, 14, 5, 1150, 1400, 0),
    ("Pump rewinding", "job", "998719", 18, 0, 0, 0, 3200, 1),
]:
    items[name] = call("POST", "/items", {"name": name, "unit": unit, "hsn": hsn, "gst_rate": gst, "stock": stock, "min_stock": mn,
                                          "buy_rate": buy, "sell_rate": sell, "is_service": svc})["id"]

customers = {}
for name, father, mobile, typ, village, caste in [
    ("Ramesh Patel", "Shri Mohan Patel", "9812341120", "Farmer", "Kherda", "अन्य पिछड़ा वर्ग"),
    ("Kamla Devi", "Shri Ram Prasad", "9712344410", "Farmer", "Kherda", "अनुसूचित जनजाति"),
    ("Gram Panchayat Ratanpur", None, "9412340091", "Panchayat", "Ratanpur", None),
    ("Rajesh Sharma", "Shri K. L. Sharma", "9912347781", "House owner", "Town", "सामान्य"),
    ("Shree Ram School", None, "9012343321", "School", "Sonkhedi", None),
    ("Mohan Lal Meena", "Shri Bhola Meena", "8812345510", "Farmer", "Bhatpura", "अनुसूचित जनजाति"),
    ("Suresh Yadav", "Shri Gopal Yadav", "9812349090", "Farmer", "Sonkhedi", "अन्य पिछड़ा वर्ग"),
    ("Dinesh Choudhary", "Shri Hari Choudhary", "9812347070", "Farmer", "Bhatpura", "अन्य पिछड़ा वर्ग"),
    ("रामलाल साहू", "श्री भगवती साहू", "9812341121", "Farmer", "घोटिया", "अन्य पिछड़ा वर्ग"),
]:
    customers[name] = call("POST", "/customers", {"name": name, "father_name": father, "mobile": mobile, "type": typ, "village": village,
                                                  "caste": caste, "block": "अं. चौकी", "district": "मोहला-मानपुर-अं. चौकी", "state": "छत्तीसगढ़"})["id"]

# Old borewell for Ramesh (2022) with a 1 HP pump -> shows up in "pump older than 3 years"
call("POST", f"/customers/{customers['Ramesh Patel']}/borewells", {"drilled_on": "2022-03-20", "depth_ft": 210, "size": '4.5"', "water_flow": '1"',
                                                                  "pump_hp": "1", "pump_installed_on": "2022-03-20", "service_due": "2027-03-01"})

supplier = call("POST", "/suppliers", {"name": "Gayatri Wires & Cables", "mobile": "9300000001", "gstin": "22ABCDE1234F1Z5"})["id"]
call("POST", "/purchases", {"supplier_id": supplier, "supplier_bill_no": "GW/2291", "purchase_date": d(6), "credit_days": 30, "bill_type": "GST",
                            "lines": [{"item_id": items["Submersible cable 4 sq mm"], "description": "Submersible cable 4 sq mm", "qty": 1000, "unit": "m", "rate": 98, "gst_rate": 18},
                                      {"item_id": items["Submersible cable 2.5 sq mm"], "description": "Submersible cable 2.5 sq mm", "qty": 500, "unit": "m", "rate": 72, "gst_rate": 18},
                                      {"item_id": items["Service wire"], "description": "Service wire", "qty": 10, "unit": "coil", "rate": 1150, "gst_rate": 18}]})


def sale(cust, days, lines, paid, bore=None, bill_type="GST", due=20, status="final"):
    body = {"customer_id": customers[cust], "sale_date": d(days), "bill_type": bill_type, "status": status, "due_date": d(days - due),
            "lines": [{"item_id": items.get(n), "description": n, "qty": q, "unit": u, "rate": r, "gst_rate": 18, "hsn": h} for n, q, u, r, h in lines],
            "payments": [{"mode": "Cash", "amount": paid}] if paid else []}
    if bore:
        body["borewell"] = bore
    return call("POST", "/sales", body)


s1 = sale("Rajesh Sharma", 200, [("Pump rewinding", 1, "job", 2966, "998719")], 2966, bill_type="NONGST")
s2 = sale("Gram Panchayat Ratanpur", 60, [("Hand pump repair", 1, "job", 18983, "998719")], 0)
s3 = sale("Suresh Yadav", 30, [("Submersible pump 1.5 HP", 1, "pc", 17500, "8413"), ("Submersible cable 2.5 sq mm", 50, "m", 90, "8544")], 14000)
s4 = sale("Mohan Lal Meena", 18, [('Borewell drilling 6.5"', 250, "ft", 100, "998719"), ("Submersible pump 1 HP", 1, "pc", 14500, "8413"), ("Column pipe, panel & fitting", 1, "set", 13000, "8481")],
          40000, bore={"drilled_on": d(18), "depth_ft": 250, "size": '6.5"', "water_flow": '1.5"', "pump_hp": "1", "pump_installed_on": d(18)})
s5 = sale("Ramesh Patel", 5, [('Borewell drilling 6.5" (0–200 ft)', 200, "ft", 95, "998719"), ('Borewell drilling 6.5" (200–300 ft)', 80, "ft", 110, "998719"),
                              ('PVC casing pipe 7"', 40, "ft", 350, "3917"), ("Submersible pump 2 HP", 1, "pc", 21500, "8413"),
                              ("Submersible cable 4 sq mm", 200, "m", 120, "8544"), ("Column pipe, panel & fitting", 1, "set", 13000, "8481")],
          80000, bore={"drilled_on": d(5), "depth_ft": 280, "size": '6.5"', "casing_ft": 40, "casing_type": "PVC", "water_flow": '2"', "static_level_ft": 85,
                       "pump_hp": "2", "pump_details": "2 HP submersible · 200 m cable", "cable_m": 200, "lat": 20.78, "lng": 80.74})
s6 = sale("Kamla Devi", 4, [('Borewell drilling 4.5"', 220, "ft", 90, "998719"), ("Submersible pump 1 HP", 1, "pc", 14500, "8413")], 40000,
          bore={"drilled_on": d(4), "depth_ft": 220, "size": '4.5"', "water_flow": '1.5"', "pump_hp": "1"})
s7 = sale("रामलाल साहू", 3, [('Borewell drilling 6.5"', 280, "ft", 100, "998719")], 33040,
          bore={"drilled_on": d(3), "depth_ft": 280, "size": '6.5"', "water_flow": '2"', "static_level_ft": 85, "lat": 20.78, "lng": 80.74})
s8 = sale("Dinesh Choudhary", 1, [('Borewell drilling 6.5"', 320, "ft", 100, "998719"), ("Submersible pump 1.5 HP", 1, "pc", 17500, "8413")], 0,
          bore={"drilled_on": d(1), "depth_ft": 320, "size": '6"', "water_flow": '2.5"'}, status="draft")

strata = [{"from": 0, "to": 20, "layer": "मिट्टी"}, {"from": 20, "to": 45, "layer": "पीली मिट्टी"}, {"from": 45, "to": 110, "layer": "रेती"},
          {"from": 110, "to": 190, "layer": "बोल्डर"}, {"from": 190, "to": 280, "layer": "कड़ा पत्थर"}]
for s in (s5, s6, s7):
    pre = call("GET", f"/certificates/prefill?sale_id={s['id']}")
    pre.update({"permit_no": "BP/2026/0418", "khasra_no": "214/2", "rig_hours": "4.5 घंटे", "dev_hours": "1 घंटा", "water_quality": "साफ · TDS 420",
                "machine_capacity": "1200-330", "submersible_setup": "V5", "pump_details": pre.get("pump_details") or "2 HP · 22 स्टेज · 200 मी. केबल",
                "static_level": "85 फीट", "remarks": "बोरवेल में अच्छा जल स्रोत 190–280 फीट के बीच प्राप्त हुआ। ड्रिलिंग एवं पम्प इंस्टॉलेशन का वीडियो QR कोड स्कैन कर देखा जा सकता है।",
                "strata": strata})
    call("POST", "/certificates", pre)

call("POST", f"/reminders/{s3['id']}/send", {"channel": "WhatsApp"})
call("POST", f"/reminders/{s4['id']}/promise", {"promise_date": d(-3)})
call("POST", "/sales", {"doc_type": "estimate", "customer_id": customers["Shree Ram School"], "sale_date": d(0),
                        "lines": [{"description": "Submersible pump 1 HP", "item_id": items["Submersible pump 1 HP"], "qty": 1, "unit": "pc", "rate": 14500, "gst_rate": 18}]})
o = call("POST", "/offers", {"title": "Rabi season pump offer", "group_key": "farmers", "channel": "WhatsApp",
                             "message": "🌾 रबी सीज़न ऑफर 🌾\n2 HP सबमर्सिबल पम्प + 100 मीटर केबल पर ₹2,000 की छूट। पुराने ग्राहकों के लिए पम्प सर्विस मुफ्त जाँच।\n📞 कॉल करें — जलधारा बोरवेल्स एण्ड पम्प",
                             "valid_till": d(-25)})
dash = call("GET", "/dashboard")
print("seeded. to collect:", dash["to_collect"], "jobs:", [(j["job_no"], j["job_status"]) for j in dash["jobs"]])
