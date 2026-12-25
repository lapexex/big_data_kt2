import csv
from pymongo import MongoClient

client = MongoClient("mongodb://localhost:27017")
db = client.shop

with open("data/events_sample.csv", newline="", encoding="utf-8") as f:
    events = [dict(row, price=int(row["price"])) for row in csv.DictReader(f)]

db.events.delete_many({})      
db.events.insert_many(events)
print("загружено:", db.events.count_documents({}))

pipeline = [
    {"$match": {"event_type": "purchase"}},
    {"$group": {"_id": "$category", "revenue": {"$sum": "$price"}}},
    {"$sort": {"revenue": -1}},
]
for row in db.events.aggregate(pipeline):
    print(row["_id"], "->", row["revenue"], "руб.")