db.events.drop(); 
const res = db.events.insertMany([ 
  {event_time: "2026-02-02T10:00:01", user_id: "u001", event_type: "view", product_id: "p100", category: "electronics", price: 14990}, 
  {event_time: "2026-02-02T10:00:07", user_id: "u002", event_type: "view", product_id: "p205", category: "books", price: 590}, 
  {event_time: "2026-02-02T10:00:15", user_id: "u001", event_type: "cart", product_id: "p100", category: "electronics", price: 14990}, 
  {event_time: "2026-02-02T10:01:02", user_id: "u003", event_type: "view", product_id: "p310", category: "clothes", price: 2490}, 
  {event_time: "2026-02-02T10:01:40", user_id: "u001", event_type: "purchase", product_id: "p100", category: "electronics", price: 14990}, 
  {event_time: "2026-02-02T10:02:11", user_id: "u002", event_type: "cart", product_id: "p205", category: "books", price: 590}, 
  {event_time: "2026-02-02T10:02:55", user_id: "u004", event_type: "view", product_id: "p100", category: "electronics", price: 14990}, 
  {event_time: "2026-02-02T10:03:20", user_id: "u002", event_type: "purchase", product_id: "p205", category: "books", price: 590} 
]); 
print("STEP1 acknowledged=" + res.acknowledged + " inserted=" + res.insertedCount); 
print("STEP1 countDocuments=" + db.events.countDocuments()); 
print("STEP2 purchases:"); 
printjson(db.events.find({event_type: "purchase"}).toArray()); 
print("STEP2 u001 history:"); 
printjson(db.events.find({user_id: "u001"}).sort({event_time: 1}).toArray()); 
print("STEP2 electronics views:"); 
printjson(db.events.find({category: "electronics", event_type: "view"}).limit(5).toArray()); 
print("STEP3a event types:"); 
printjson(db.events.aggregate([{$group: {_id: "$event_type", cnt: {$sum: 1}}}]).toArray()); 
print("STEP3b revenue by category:"); 
printjson(db.events.aggregate([{$match: {event_type: "purchase"}}, {$group: {_id: "$category", revenue: {$sum: "$price"}}}, {$sort: {revenue: -1}}]).toArray()); 
db.events.insertOne({event_time: "2026-02-02T10:05:00", user_id: "u005", event_type: "purchase", product_id: "p310", category: "clothes", price: 2490, promo: "SALE10"}); 
print("STEP4 promo exists:"); 
printjson(db.events.find({promo: {$exists: true}}).toArray()); 
print("STEP4 group by promo:"); 
printjson(db.events.aggregate([{$group: {_id: "$promo", cnt: {$sum: 1}}}]).toArray()); 
print("STEP5 BEFORE index:"); 
let before = db.events.find({user_id: "u001"}).explain("executionStats").executionStats; 
print("nReturned=" + before.nReturned + " totalDocsExamined=" + before.totalDocsExamined); 
printjson(db.events.find({user_id: "u001"}).explain("executionStats").queryPlanner.winningPlan); 
db.events.createIndex({user_id: 1}); 
print("STEP5 AFTER index:"); 
let after = db.events.find({user_id: "u001"}).explain("executionStats").executionStats; 
print("nReturned=" + after.nReturned + " totalDocsExamined=" + after.totalDocsExamined); 
printjson(db.events.find({user_id: "u001"}).explain("executionStats").queryPlanner.winningPlan); 
