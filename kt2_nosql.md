# Отчёт по NoSQL: MongoDB и Redis

## Шаги

### Шаг 1. Загрузка событий

В базу `shop` в коллекцию `events` вставлено 8 документов через `insertMany`, MongoDB сгенерировала уникальные `_id`. Ошибка `ns not found shop.events` в начале вывода появилась только потому, что коллекции ещё не существовало перед очисткой, на вставку это не повлияло.
acknowledged=true
count=8

### Шаг 2. Выборки
--- purchases ---
~~~ [
{
_id: ObjectId('6b2e9e542ababaa0e140d413'),
event_time: '2026-02-02T10:01:40',
user_id: 'u001',
event_type: 'purchase',
product_id: 'p100',
category: 'electronics',
price: 14990
},
{
_id: ObjectId('6b2e9e542ababaa0e140d416'),
event_time: '2026-02-02T10:03:20',
user_id: 'u002',
event_type: 'purchase',
product_id: 'p205',
category: 'books',
price: 590
}
]
~~~
--- u001 history ---
~~~ [
{
_id: ObjectId('6b2e9e542ababaa0e140d40f'),
event_time: '2026-02-02T10:00:01',
user_id: 'u001',
event_type: 'view',
product_id: 'p100',
category: 'electronics',
price: 14990
},
{
_id: ObjectId('6b2e9e542ababaa0e140d411'),
event_time: '2026-02-02T10:00:15',
user_id: 'u001',
event_type: 'cart',
product_id: 'p100',
category: 'electronics',
price: 14990
},
{
_id: ObjectId('6b2e9e542ababaa0e140d413'),
event_time: '2026-02-02T10:01:40',
user_id: 'u001',
event_type: 'purchase',
product_id: 'p100',
category: 'electronics',
price: 14990
}
] ~~~
--- electronics views ---
~~~ [
{
_id: ObjectId('6b2e9e542ababaa0e140d40f'),
event_time: '2026-02-02T10:00:01',
user_id: 'u001',
event_type: 'view',
product_id: 'p100',
category: 'electronics',
price: 14990
},
{
_id: ObjectId('6b2e9e542ababaa0e140d415'),
event_time: '2026-02-02T10:02:55',
user_id: 'u004',
event_type: 'view',
product_id: 'p100',
category: 'electronics',
price: 14990
}
]
~~~
### Шаг 3. Агрегации и SQL-эквиваленты
~~~
db.events.aggregate([
  { $group: { _id: "$event_type", cnt: { $sum: 1 } } }
])

[
  {
    _id: 'cart',
    cnt: 2
  },
  {
    _id: 'purchase',
    cnt: 2
  },
  {
    _id: 'view',
    cnt: 4
  }
]
[
  {
    _id: 'electronics',
    revenue: 14990
  },
  {
    _id: 'books',
    revenue: 590
  }
]
~~~
### ШАГ 4
~~~ [
  {
    _id: ObjectId('6b2e9eb991f88533fe765e04'),
    event_time: '2026-02-02T10:05:00',
    user_id: 'u005',
    event_type: 'purchase',
    product_id: 'p310',
    category: 'clothes',
    price: 2490,
    promo: 'SALE10'
  }
]
[
  {
    _id: 'SALE10',
    cnt: 1
  },
  {
    _id: null,
    cnt: 8
  }
]
~~~
### ШАГ 5 ДО ИНДЕКСА 
nReturned=3 totalDocsExamined=9
~~~ {
  stage: 'COLLSCAN',
  filter: {
    user_id: {
      '$eq': 'u001'
    }
  },
  direction: 'forward'
} ~~~

### ШАГ 5 ПОСЛЕ ИНДЕКСА
nReturned=3 totalDocsExamined=3
~~~ {
  stage: 'FETCH',
  inputStage: {
    stage: 'IXSCAN',
    keyPattern: {
      user_id: 1
    },
    indexName: 'user_id_1',
    isMultiKey: false,
    multiKeyPaths: {
      user_id: []
    },
    isUnique: false,
    isSparse: false,
    isPartial: false,
    indexVersion: 2,
    direction: 'forward',
    indexBounds: {
      user_id: [
        '["u001", "u001"]'
      ]
    }
  }
}
~~~
### ШАГ 6

C:\Users\Logika\Downloads\meaw\big_data_kt2>python load_and_query.py
загружено: 8
electronics -> 14990 руб.
books -> 590 руб.

### Ответы на вопросы

1. Обоснование выбора хранилища для событий магазина
Для событий магазина выбран документный тип NoSQL, MongoDB. События имеют полуструктурированный вид: со временем появляются новые поля вроде промокода, а жёсткие миграции схемы только мешают. Запросы при этом разнообразные: выборки по пользователю, времени, типу события и категории с группировками и сортировками, и агрегационный конвейер MongoDB хорошо на это ложится. Кроме того, базу проще масштабировать горизонтально под растущий поток событий.

2. CAP-компромисс для двух задач
а) Остатки товара. Выбираем согласованность и устойчивость к разделению сети (CP). Нельзя допустить, чтобы при сбое сети два узла одновременно продали последний товар и остатки разошлись. Лучше временно отклонить операцию, чем продать один товар дважды.

б) Счётчик просмотров. Выбираем доступность и устойчивость к разделению сети (AP) с eventual consistency. Если счётчик временно отстанет на пару просмотров, ничего страшного не случится, а блокировка страницы товара из-за недоступности узла была бы хуже.

3. Выигрыш и риск гибкой схемы
Выигрыш в том, что новые поля можно добавлять в документы на лету, без остановки сервиса и без миграций. Риск в том, что ответственность за однородность данных ложится на код приложения: программист должен в каждом запросе помнить, что поля может не быть. Если схему не контролировать, в коллекции через время накопится несколько поколений документов, и отчёты станут ненадёжными.

4. Сравнение с реляционным подходом
В PostgreSQL было бы удобнее хранить строгие транзакционные данные магазина: заказы, остатки, платежи, где важны внешние ключи и ACID-транзакции. Сложнее было бы с быстро меняющейся структурой событий: каждая новая колонка требовала бы миграции, а разнородные поля пришлось бы складывать в JSONB и вручную следить за составом. На больших потоках событий реляционной базе тяжелее масштабироваться горизонтально без шардирования.