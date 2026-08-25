-- NEFO F&B - import backup nefo-pos-backup-2026-08-25.json (IDEMPOTENT / no duplicates)
-- Only inserts rows that do NOT already exist; existing rows are left untouched.
-- Safe to run multiple times. Run the ENTIRE script in Supabase SQL Editor (auto-commit).

-- 1. Staging table
create temp table legacy_backup (data jsonb not null);

-- 2. Load backup JSON
insert into legacy_backup (data) values ('{
  "schemaVersion": 1,
  "exportedAt": "2026-08-25T09:49:56.214Z",
  "app": "nefo-coffee-pos",
  "data": {
    "products": [
      {
        "name": "Nefo",
        "category": "Drink",
        "price": 12000,
        "id": "nefo"
      },
      {
        "name": "Milky Nefo",
        "category": "Drink",
        "price": 15000,
        "id": "milky-nefo"
      },
      {
        "name": "Americano",
        "category": "Drink",
        "price": 12000,
        "id": "americano"
      },
      {
        "name": "Americano Lemonade",
        "category": "Drink",
        "price": 15000,
        "id": "americano-lemonade"
      },
      {
        "id": "chizzy",
        "name": "Chizzy",
        "price": 22000,
        "category": "Drink"
      },
      {
        "name": "Karen",
        "category": "Drink",
        "price": 18000,
        "id": "karen"
      },
      {
        "name": "Vanny",
        "category": "Drink",
        "price": 18000,
        "id": "vanny"
      },
      {
        "name": "Choco",
        "category": "Drink",
        "price": 15000,
        "id": "choco"
      },
      {
        "name": "Matcha",
        "category": "Drink",
        "price": 20000,
        "id": "matcha"
      },
      {
        "name": "Belly",
        "category": "Drink",
        "price": 15000,
        "id": "belly"
      },
      {
        "name": "Milo",
        "category": "Drink",
        "price": 15000,
        "id": "milo"
      },
      {
        "name": "Nasi lalap",
        "category": "Food",
        "price": 20000,
        "id": "nasi-lalap"
      },
      {
        "name": "Nasi Goreng",
        "category": "Food",
        "price": 18000,
        "id": "nasi-goreng"
      },
      {
        "name": "Nasi goreng special",
        "category": "Food",
        "price": 23000,
        "id": "nasi-goreng-special"
      },
      {
        "name": "Mie goreng",
        "category": "Food",
        "price": 18000,
        "id": "mie-goreng"
      },
      {
        "name": "Mie goreng special",
        "category": "Food",
        "price": 23000,
        "id": "mie-goreng-special"
      },
      {
        "name": "indomie goreng",
        "category": "Food",
        "price": 12000,
        "id": "indomie-goreng"
      },
      {
        "name": "Indomie kuah",
        "category": "Food",
        "price": 12000,
        "id": "indomie-kuah"
      },
      {
        "name": "Kentang goreng",
        "category": "Snack",
        "price": 15000,
        "id": "kentang-goreng"
      },
      {
        "name": "Mix Platter",
        "category": "Snack",
        "price": 20000,
        "id": "mix-platter"
      },
      {
        "name": "Rotkar coklat",
        "category": "Snack",
        "price": 12000,
        "id": "rotkar-coklat"
      },
      {
        "name": "Rotkar keju",
        "category": "Snack",
        "price": 12000,
        "id": "rotkar-keju"
      },
      {
        "name": "Rotkar ovaltine",
        "category": "Snack",
        "price": 15000,
        "id": "rotkar-ovaltine"
      },
      {
        "name": "Alpukat",
        "category": "Juice",
        "price": 15000,
        "id": "alpukat"
      },
      {
        "name": "Apel",
        "category": "Juice",
        "price": 15000,
        "id": "apel"
      },
      {
        "name": "Mangga",
        "category": "Juice",
        "price": 15000,
        "id": "mangga"
      },
      {
        "name": "Naga",
        "category": "Juice",
        "price": 15000,
        "id": "naga"
      },
      {
        "name": "Teh",
        "category": "Drink",
        "price": 5000,
        "id": "teh"
      },
      {
        "name": "Teh Tarik",
        "category": "Drink",
        "price": 10000,
        "id": "teh-tarik"
      },
      {
        "name": "Es Jeruk Peras",
        "category": "Drink",
        "price": 5000,
        "id": "es-jeruk-peras"
      },
      {
        "name": "Mocca",
        "category": "Drink",
        "price": 15000,
        "id": "mocca"
      },
      {
        "name": "Milk",
        "category": "Drink",
        "price": 10000,
        "id": "milk"
      },
      {
        "name": "Gorengan",
        "category": "Snack",
        "price": 2000,
        "id": "pisang-goreng"
      },
      {
        "name": "Mineral",
        "category": "Drink",
        "price": 5000,
        "id": "mineral"
      },
      {
        "name": "Rotkar Cok-Ju",
        "category": "Snack",
        "price": 15000,
        "id": "rotkar-cok-ju"
      },
      {
        "name": "Nasi",
        "category": "Food",
        "price": 5000,
        "id": "nasi"
      },
      {
        "name": "krupuk",
        "category": "Snack",
        "price": 5000,
        "id": "krupuk"
      },
      {
        "name": "Taro",
        "category": "Drink",
        "price": 15000,
        "id": "taro"
      },
      {
        "name": "Ayam Goreng",
        "category": "Food",
        "price": 10000,
        "id": "ayam-goreng"
      },
      {
        "name": "Soto",
        "category": "Food",
        "price": 18000,
        "id": "soto"
      },
      {
        "name": "Pisang coklat",
        "category": "Snack",
        "price": 12000,
        "id": "pisang-coklat"
      },
      {
        "name": "Pisang keju",
        "category": "Snack",
        "price": 12000,
        "id": "pisang-keju"
      },
      {
        "name": "Pisang Cok-Ju",
        "category": "Snack",
        "price": 15000,
        "id": "pisang-cok-ju"
      },
      {
        "name": "Nasgor Pagi",
        "category": "Food",
        "price": 15000,
        "id": "nasgor-pagi"
      },
      {
        "name": "Naslap Pagi",
        "category": "Food",
        "price": 15000,
        "id": "naslap-pagi"
      },
      {
        "name": "Caffe Latte",
        "category": "Drink",
        "price": 18000,
        "id": "caffe-latte"
      }
    ],
    "transactions": [
      {
        "id": "TRX-3185",
        "created_at": "2026-08-25T09:34:09.658Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "pending",
        "payment_method": null
      },
      {
        "id": "TRX-3184",
        "created_at": "2026-08-25T09:26:12.799Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "pending",
        "payment_method": null
      },
      {
        "id": "TRX-3183",
        "created_at": "2026-08-25T09:03:04.750Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "pending",
        "payment_method": null
      },
      {
        "id": "TRX-3182",
        "created_at": "2026-08-25T06:02:35.490Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3181",
        "created_at": "2026-08-25T04:03:14.589Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-3180",
        "created_at": "2026-08-25T03:54:40.971Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3179",
        "created_at": "2026-08-25T03:54:37.960Z",
        "items": [
          {
            "product_name": "Caffe Latte",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-3178",
        "created_at": "2026-08-23T15:11:14.625Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 2,
            "price": 5000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-3177",
        "created_at": "2026-08-23T14:45:27.016Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-3176",
        "created_at": "2026-08-23T14:28:41.985Z",
        "items": [
          {
            "product_name": "Pisang coklat",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Naga",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 32000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3175",
        "created_at": "2026-08-23T14:18:29.480Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3174",
        "created_at": "2026-08-23T13:43:38.315Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-3173",
        "created_at": "2026-08-23T13:40:22.726Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3172",
        "created_at": "2026-08-23T13:13:03.889Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 17000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3171",
        "created_at": "2026-08-23T13:10:51.309Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3170",
        "created_at": "2026-08-23T12:58:06.483Z",
        "items": [
          {
            "product_name": "Naga",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Pisang keju",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Americano",
            "quantity": 2,
            "price": 12000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 63000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-3169",
        "created_at": "2026-08-23T12:46:20.639Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3168",
        "created_at": "2026-08-23T12:42:40.681Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3167",
        "created_at": "2026-08-23T12:33:23.405Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          },
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-3166",
        "created_at": "2026-08-23T12:31:22.266Z",
        "items": [
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 23000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-3165",
        "created_at": "2026-08-23T12:26:47.586Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3164",
        "created_at": "2026-08-23T12:23:07.369Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3163",
        "created_at": "2026-08-23T12:20:50.599Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3162",
        "created_at": "2026-08-23T12:17:10.552Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3161",
        "created_at": "2026-08-23T12:12:31.843Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3160",
        "created_at": "2026-08-23T12:09:21.848Z",
        "items": [
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3159",
        "created_at": "2026-08-23T11:57:40.854Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3158",
        "created_at": "2026-08-23T11:44:55.280Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3157",
        "created_at": "2026-08-23T11:31:41.443Z",
        "items": [
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          }
        ],
        "total_amount": 23000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3156",
        "created_at": "2026-08-23T11:09:53.186Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3155",
        "created_at": "2026-08-23T11:06:51.649Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          }
        ],
        "total_amount": 35000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3154",
        "created_at": "2026-08-23T10:57:44.864Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 2,
            "price": 5000
          },
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3153",
        "created_at": "2026-08-23T06:04:06.107Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3152",
        "created_at": "2026-08-23T06:03:35.942Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 4,
            "price": 5000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3151",
        "created_at": "2026-08-23T04:39:08.320Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3150",
        "created_at": "2026-08-22T15:34:14.218Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 35000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3149",
        "created_at": "2026-08-22T15:22:25.621Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3148",
        "created_at": "2026-08-22T15:12:55.066Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3147",
        "created_at": "2026-08-22T15:07:11.807Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3146",
        "created_at": "2026-08-22T15:05:20.497Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "indomie goreng",
            "quantity": 2,
            "price": 12000
          },
          {
            "product_name": "Nasi",
            "quantity": 2,
            "price": 5000
          }
        ],
        "total_amount": 49000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3145",
        "created_at": "2026-08-22T14:59:12.269Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3144",
        "created_at": "2026-08-22T14:53:55.245Z",
        "items": [
          {
            "product_name": "Ayam Goreng",
            "quantity": 2,
            "price": 10000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3143",
        "created_at": "2026-08-22T14:52:10.506Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3142",
        "created_at": "2026-08-22T14:50:07.965Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3141",
        "created_at": "2026-08-22T14:42:05.306Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3140",
        "created_at": "2026-08-22T14:00:53.631Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3139",
        "created_at": "2026-08-22T13:57:36.259Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3138",
        "created_at": "2026-08-22T13:56:36.258Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3137",
        "created_at": "2026-08-22T13:52:36.763Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3136",
        "created_at": "2026-08-22T13:52:14.870Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3135",
        "created_at": "2026-08-22T13:49:22.936Z",
        "items": [
          {
            "product_name": "Taro",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3134",
        "created_at": "2026-08-22T13:39:02.737Z",
        "items": [
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 23000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3133",
        "created_at": "2026-08-22T13:28:55.391Z",
        "items": [
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3132",
        "created_at": "2026-08-22T13:25:35.453Z",
        "items": [
          {
            "product_name": "indomie goreng",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 2,
            "price": 10000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 52000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-3131",
        "created_at": "2026-08-22T13:19:53.913Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-3130",
        "created_at": "2026-08-22T13:16:47.607Z",
        "items": [
          {
            "product_name": "indomie goreng",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Nasi",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 22000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3129",
        "created_at": "2026-08-22T13:07:36.182Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3128",
        "created_at": "2026-08-22T13:07:03.349Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3127",
        "created_at": "2026-08-22T12:58:59.982Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3126",
        "created_at": "2026-08-22T12:55:06.728Z",
        "items": [
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3125",
        "created_at": "2026-08-22T12:50:55.509Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 3,
            "price": 12000
          }
        ],
        "total_amount": 36000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3124",
        "created_at": "2026-08-22T12:47:59.201Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-3123",
        "created_at": "2026-08-22T12:45:20.861Z",
        "items": [
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3122",
        "created_at": "2026-08-22T12:44:15.255Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-3121",
        "created_at": "2026-08-22T12:41:18.920Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3120",
        "created_at": "2026-08-22T12:34:04.249Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3119",
        "created_at": "2026-08-22T12:33:55.148Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3117",
        "created_at": "2026-08-22T12:22:58.966Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3116",
        "created_at": "2026-08-22T12:06:38.513Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3115",
        "created_at": "2026-08-22T12:05:00.008Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3114",
        "created_at": "2026-08-22T12:03:42.238Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3113",
        "created_at": "2026-08-22T11:58:14.462Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3112",
        "created_at": "2026-08-22T11:51:52.734Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 2,
            "price": 5000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3111",
        "created_at": "2026-08-22T11:50:43.830Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3110",
        "created_at": "2026-08-22T11:50:28.300Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3109",
        "created_at": "2026-08-22T11:45:47.391Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          },
          {
            "product_name": "Pisang Cok-Ju",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 40000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3108",
        "created_at": "2026-08-22T11:45:19.179Z",
        "items": [
          {
            "product_name": "Taro",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3106",
        "created_at": "2026-08-22T11:25:24.578Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-3105",
        "created_at": "2026-08-22T11:20:31.853Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3104",
        "created_at": "2026-08-22T11:03:49.338Z",
        "items": [
          {
            "product_name": "Vanny",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3103",
        "created_at": "2026-08-22T10:26:02.572Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3102",
        "created_at": "2026-08-22T04:21:50.683Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3101",
        "created_at": "2026-08-21T15:30:44.971Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3100",
        "created_at": "2026-08-21T14:57:30.899Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 2,
            "price": 15000
          },
          {
            "product_name": "Taro",
            "quantity": 2,
            "price": 15000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 65000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-3099",
        "created_at": "2026-08-21T14:45:32.402Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3098",
        "created_at": "2026-08-21T14:34:12.786Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3097",
        "created_at": "2026-08-21T14:31:35.455Z",
        "items": [
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 28000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3096",
        "created_at": "2026-08-21T14:23:44.919Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3095",
        "created_at": "2026-08-21T14:21:16.118Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-3094",
        "created_at": "2026-08-21T14:14:34.178Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3093",
        "created_at": "2026-08-21T14:11:19.391Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3092",
        "created_at": "2026-08-21T14:10:42.573Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Taro",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 42000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3091",
        "created_at": "2026-08-21T14:00:08.094Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3090",
        "created_at": "2026-08-21T13:58:00.673Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3089",
        "created_at": "2026-08-21T13:51:57.609Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3088",
        "created_at": "2026-08-21T13:40:48.106Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 2,
            "price": 20000
          },
          {
            "product_name": "Mie goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Mangga",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 98000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3087",
        "created_at": "2026-08-21T13:24:56.317Z",
        "items": [
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3086",
        "created_at": "2026-08-21T13:23:48.932Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3085",
        "created_at": "2026-08-21T13:23:43.744Z",
        "items": [
          {
            "product_name": "Matcha",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-3084",
        "created_at": "2026-08-21T12:50:10.965Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3083",
        "created_at": "2026-08-21T12:50:07.430Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 27000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3082",
        "created_at": "2026-08-21T12:48:52.342Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3081",
        "created_at": "2026-08-21T12:43:41.141Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3080",
        "created_at": "2026-08-21T12:43:18.023Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 33000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3079",
        "created_at": "2026-08-21T12:42:07.235Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-3078",
        "created_at": "2026-08-21T12:33:11.004Z",
        "items": [
          {
            "product_name": "indomie goreng",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 17000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-3077",
        "created_at": "2026-08-21T12:22:01.025Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3076",
        "created_at": "2026-08-21T12:06:47.486Z",
        "items": [
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          }
        ],
        "total_amount": 23000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3075",
        "created_at": "2026-08-21T12:03:35.722Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 2,
            "price": 20000
          },
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 45000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-3074",
        "created_at": "2026-08-21T12:02:16.880Z",
        "items": [
          {
            "product_name": "Mie goreng special",
            "quantity": 1,
            "price": 23000
          }
        ],
        "total_amount": 23000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3073",
        "created_at": "2026-08-21T11:57:17.648Z",
        "items": [
          {
            "product_name": "Chizzy",
            "quantity": 1,
            "price": 22000
          }
        ],
        "total_amount": 22000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3072",
        "created_at": "2026-08-21T11:51:50.207Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          },
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3071",
        "created_at": "2026-08-21T11:41:44.065Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3070",
        "created_at": "2026-08-21T11:41:39.803Z",
        "items": [
          {
            "product_name": "Indomie kuah",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Nasi",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 22000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3069",
        "created_at": "2026-08-21T11:24:54.716Z",
        "items": [
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Mie goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          },
          {
            "product_name": "Naga",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 66000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3067",
        "created_at": "2026-08-21T11:16:12.557Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3066",
        "created_at": "2026-08-21T11:04:03.476Z",
        "items": [
          {
            "product_name": "Chizzy",
            "quantity": 1,
            "price": 22000
          }
        ],
        "total_amount": 22000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3065",
        "created_at": "2026-08-21T11:03:19.633Z",
        "items": [
          {
            "product_name": "Vanny",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3064",
        "created_at": "2026-08-20T15:48:50.161Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Belly",
            "quantity": 2,
            "price": 15000
          },
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 54000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3063",
        "created_at": "2026-08-20T15:31:28.120Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3062",
        "created_at": "2026-08-20T14:49:11.755Z",
        "items": [
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3061",
        "created_at": "2026-08-20T14:39:51.293Z",
        "items": [
          {
            "product_name": "Nasi Goreng",
            "quantity": 6,
            "price": 18000
          }
        ],
        "total_amount": 108000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3060",
        "created_at": "2026-08-20T14:24:38.803Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-3059",
        "created_at": "2026-08-20T14:00:28.049Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3058",
        "created_at": "2026-08-20T13:59:31.558Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3057",
        "created_at": "2026-08-20T13:55:47.999Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3056",
        "created_at": "2026-08-20T13:55:28.921Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3055",
        "created_at": "2026-08-20T13:53:56.407Z",
        "items": [
          {
            "product_name": "Caffe Latte",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3054",
        "created_at": "2026-08-20T13:52:33.290Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3053",
        "created_at": "2026-08-20T13:47:41.934Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-3052",
        "created_at": "2026-08-20T13:43:23.202Z",
        "items": [
          {
            "product_name": "indomie goreng",
            "quantity": 2,
            "price": 12000
          },
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 29000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3051",
        "created_at": "2026-08-20T13:39:44.539Z",
        "items": [
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-3050",
        "created_at": "2026-08-20T13:38:09.113Z",
        "items": [
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Indomie kuah",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 45000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-3049",
        "created_at": "2026-08-20T13:21:49.398Z",
        "items": [
          {
            "product_name": "Apel",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Pisang keju",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 32000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3048",
        "created_at": "2026-08-20T13:20:16.561Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3047",
        "created_at": "2026-08-20T13:10:47.428Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 32000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3046",
        "created_at": "2026-08-20T12:48:11.082Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3045",
        "created_at": "2026-08-20T12:41:29.058Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3044",
        "created_at": "2026-08-20T12:38:21.504Z",
        "items": [
          {
            "product_name": "Vanny",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3043",
        "created_at": "2026-08-20T12:36:40.003Z",
        "items": [
          {
            "product_name": "Chizzy",
            "quantity": 1,
            "price": 22000
          }
        ],
        "total_amount": 22000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-3042",
        "created_at": "2026-08-20T12:35:56.825Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 2,
            "price": 5000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3041",
        "created_at": "2026-08-20T12:32:54.083Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3040",
        "created_at": "2026-08-20T12:30:27.603Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          },
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 47000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-3039",
        "created_at": "2026-08-20T12:21:25.517Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3038",
        "created_at": "2026-08-20T12:21:00.579Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3037",
        "created_at": "2026-08-20T12:20:19.236Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3036",
        "created_at": "2026-08-20T12:19:46.702Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Naga",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Pisang coklat",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 81000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3035",
        "created_at": "2026-08-20T12:08:56.863Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3034",
        "created_at": "2026-08-20T11:58:47.048Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3033",
        "created_at": "2026-08-20T11:54:05.975Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3032",
        "created_at": "2026-08-20T11:26:13.881Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-3031",
        "created_at": "2026-08-20T11:25:56.047Z",
        "items": [
          {
            "product_name": "Karen",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3030",
        "created_at": "2026-08-20T11:10:47.982Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "indomie goreng",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Nasi",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 29000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3029",
        "created_at": "2026-08-20T11:00:30.408Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3025",
        "created_at": "2026-08-20T10:55:14.006Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3024",
        "created_at": "2026-08-20T09:21:42.773Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-3023",
        "created_at": "2026-08-20T09:21:18.386Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 29000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3022",
        "created_at": "2026-08-20T09:20:24.976Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3021",
        "created_at": "2026-08-20T09:20:11.459Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3020",
        "created_at": "2026-08-20T09:19:48.755Z",
        "items": [
          {
            "product_name": "Naslap Pagi",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-3019",
        "created_at": "2026-08-19T15:23:25.650Z",
        "items": [
          {
            "product_name": "Karen",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3018",
        "created_at": "2026-08-19T15:14:28.783Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 8,
            "price": 20000
          },
          {
            "product_name": "Teh",
            "quantity": 8,
            "price": 5000
          },
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 2,
            "price": 5000
          }
        ],
        "total_amount": 210000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-3017",
        "created_at": "2026-08-19T14:26:58.740Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-3016",
        "created_at": "2026-08-19T14:20:43.448Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 2,
            "price": 5000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-3015",
        "created_at": "2026-08-19T14:02:44.262Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3014",
        "created_at": "2026-08-19T13:57:01.269Z",
        "items": [
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3013",
        "created_at": "2026-08-19T13:53:23.119Z",
        "items": [
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3012",
        "created_at": "2026-08-19T13:51:43.382Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-3011",
        "created_at": "2026-08-19T13:33:12.589Z",
        "items": [
          {
            "product_name": "Mie goreng",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3010",
        "created_at": "2026-08-19T13:17:35.916Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-3009",
        "created_at": "2026-08-19T13:13:17.950Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Rotkar Cok-Ju",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mie goreng",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 48000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-3008",
        "created_at": "2026-08-19T13:07:04.208Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-3007",
        "created_at": "2026-08-19T13:04:08.489Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-3006",
        "created_at": "2026-08-19T13:02:36.549Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 33000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-3005",
        "created_at": "2026-08-19T13:02:04.280Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3004",
        "created_at": "2026-08-19T12:58:09.069Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 2,
            "price": 5000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3003",
        "created_at": "2026-08-19T12:54:33.667Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3002",
        "created_at": "2026-08-19T12:53:28.925Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3001",
        "created_at": "2026-08-19T12:48:52.777Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-3000",
        "created_at": "2026-08-19T12:48:23.867Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2999",
        "created_at": "2026-08-19T12:39:00.024Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2998",
        "created_at": "2026-08-19T12:31:05.972Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2997",
        "created_at": "2026-08-19T12:29:50.776Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 2,
            "price": 5000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 22000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2995",
        "created_at": "2026-08-19T12:27:36.156Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 28000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2994",
        "created_at": "2026-08-19T12:26:22.316Z",
        "items": [
          {
            "product_name": "Apel",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2993",
        "created_at": "2026-08-19T12:23:54.119Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 2,
            "price": 5000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2992",
        "created_at": "2026-08-19T12:20:00.077Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2991",
        "created_at": "2026-08-19T11:45:17.948Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 2,
            "price": 10000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2990",
        "created_at": "2026-08-19T09:41:51.353Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2989",
        "created_at": "2026-08-19T09:21:23.373Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2988",
        "created_at": "2026-08-19T09:16:46.839Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2987",
        "created_at": "2026-08-18T15:01:49.080Z",
        "items": [
          {
            "product_name": "Taro",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2986",
        "created_at": "2026-08-18T14:55:18.298Z",
        "items": [
          {
            "product_name": "Karen",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2985",
        "created_at": "2026-08-18T14:33:58.957Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 2,
            "price": 10000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2984",
        "created_at": "2026-08-18T14:21:55.097Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2983",
        "created_at": "2026-08-18T14:14:25.751Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 2,
            "price": 10000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2981",
        "created_at": "2026-08-18T13:15:17.716Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2980",
        "created_at": "2026-08-18T13:12:13.626Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2979",
        "created_at": "2026-08-18T12:47:22.288Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2978",
        "created_at": "2026-08-18T12:41:40.280Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2977",
        "created_at": "2026-08-18T12:41:33.707Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2976",
        "created_at": "2026-08-18T12:41:12.806Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          },
          {
            "product_name": "Rotkar coklat",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 36000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2975",
        "created_at": "2026-08-18T12:33:05.617Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2974",
        "created_at": "2026-08-18T12:08:52.095Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 2,
            "price": 5000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2973",
        "created_at": "2026-08-18T11:57:40.150Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2972",
        "created_at": "2026-08-18T11:48:09.267Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 2,
            "price": 10000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2971",
        "created_at": "2026-08-18T11:36:25.362Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2970",
        "created_at": "2026-08-18T11:33:44.360Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2969",
        "created_at": "2026-08-18T06:01:02.366Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2968",
        "created_at": "2026-08-18T04:49:44.937Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2967",
        "created_at": "2026-08-18T04:27:05.749Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 5,
            "price": 20000
          },
          {
            "product_name": "Teh",
            "quantity": 4,
            "price": 5000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 125000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2965",
        "created_at": "2026-08-18T03:06:10.853Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 2,
            "price": 10000
          },
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 25000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2964",
        "created_at": "2026-08-17T14:28:31.428Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 48000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2963",
        "created_at": "2026-08-17T13:24:51.297Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2962",
        "created_at": "2026-08-17T13:14:27.827Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2961",
        "created_at": "2026-08-17T13:09:44.399Z",
        "items": [
          {
            "product_name": "Karen",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2960",
        "created_at": "2026-08-17T13:04:58.465Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2959",
        "created_at": "2026-08-17T12:54:37.722Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2958",
        "created_at": "2026-08-17T12:54:14.762Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2957",
        "created_at": "2026-08-17T12:45:55.585Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 2,
            "price": 5000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2956",
        "created_at": "2026-08-17T12:41:54.800Z",
        "items": [
          {
            "product_name": "indomie goreng",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          }
        ],
        "total_amount": 35000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2955",
        "created_at": "2026-08-17T12:40:35.611Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2954",
        "created_at": "2026-08-17T12:35:28.747Z",
        "items": [
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 33000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2953",
        "created_at": "2026-08-17T12:34:29.530Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          },
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 25000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2952",
        "created_at": "2026-08-17T12:27:34.453Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2951",
        "created_at": "2026-08-17T12:22:29.269Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2950",
        "created_at": "2026-08-17T12:22:17.397Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2949",
        "created_at": "2026-08-17T12:14:33.070Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Matcha",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 50000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2948",
        "created_at": "2026-08-17T12:10:30.708Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 2,
            "price": 10000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2947",
        "created_at": "2026-08-17T12:01:44.781Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2946",
        "created_at": "2026-08-17T11:56:46.074Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2945",
        "created_at": "2026-08-17T11:56:16.819Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 2,
            "price": 10000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2944",
        "created_at": "2026-08-17T11:55:25.538Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Mie goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 33000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2943",
        "created_at": "2026-08-17T11:48:04.791Z",
        "items": [
          {
            "product_name": "indomie goreng",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2942",
        "created_at": "2026-08-17T11:46:23.836Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 2,
            "price": 5000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2941",
        "created_at": "2026-08-17T11:30:13.211Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 27000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2940",
        "created_at": "2026-08-17T11:28:29.136Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2939",
        "created_at": "2026-08-17T11:27:25.964Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2938",
        "created_at": "2026-08-17T11:23:01.880Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2937",
        "created_at": "2026-08-17T11:22:49.564Z",
        "items": [
          {
            "product_name": "Karen",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 33000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2936",
        "created_at": "2026-08-17T10:29:35.926Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2935",
        "created_at": "2026-08-16T14:30:48.464Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2933",
        "created_at": "2026-08-16T14:07:51.201Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 22000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2932",
        "created_at": "2026-08-16T13:43:36.692Z",
        "items": [
          {
            "product_name": "Pisang keju",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2931",
        "created_at": "2026-08-16T13:39:17.372Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2930",
        "created_at": "2026-08-16T13:12:25.906Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 17000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2929",
        "created_at": "2026-08-16T13:11:42.396Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2928",
        "created_at": "2026-08-16T13:02:47.286Z",
        "items": [
          {
            "product_name": "Taro",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Pisang keju",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 42000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2927",
        "created_at": "2026-08-16T13:01:25.542Z",
        "items": [
          {
            "product_name": "Karen",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2925",
        "created_at": "2026-08-16T12:30:45.775Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2924",
        "created_at": "2026-08-16T12:30:40.070Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2923",
        "created_at": "2026-08-16T12:14:04.284Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 9,
            "price": 20000
          },
          {
            "product_name": "Teh",
            "quantity": 9,
            "price": 5000
          }
        ],
        "total_amount": 225000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2922",
        "created_at": "2026-08-16T11:59:56.988Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2921",
        "created_at": "2026-08-16T11:45:32.685Z",
        "items": [
          {
            "product_name": "Karen",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2920",
        "created_at": "2026-08-16T11:44:31.758Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 17000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2919",
        "created_at": "2026-08-16T11:42:08.558Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Pisang keju",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Mangga",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 42000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2918",
        "created_at": "2026-08-16T11:40:13.569Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2916",
        "created_at": "2026-08-16T10:35:19.053Z",
        "items": [
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 37000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2915",
        "created_at": "2026-08-16T09:12:07.302Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2914",
        "created_at": "2026-08-16T09:11:58.181Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 3,
            "price": 12000
          }
        ],
        "total_amount": 36000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2913",
        "created_at": "2026-08-15T15:37:22.309Z",
        "items": [
          {
            "product_name": "Taro",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2912",
        "created_at": "2026-08-15T15:37:13.074Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Naslap Pagi",
            "quantity": 4,
            "price": 15000
          },
          {
            "product_name": "Teh",
            "quantity": 2,
            "price": 5000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 87000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2911",
        "created_at": "2026-08-15T15:21:12.324Z",
        "items": [
          {
            "product_name": "Pisang keju",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          },
          {
            "product_name": "Nasi lalap",
            "quantity": 9,
            "price": 20000
          },
          {
            "product_name": "Naga",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Teh",
            "quantity": 8,
            "price": 5000
          },
          {
            "product_name": "Gorengan",
            "quantity": 25,
            "price": 2000
          }
        ],
        "total_amount": 307000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2910",
        "created_at": "2026-08-15T14:50:14.551Z",
        "items": [
          {
            "product_name": "Pisang Cok-Ju",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2909",
        "created_at": "2026-08-15T14:41:04.716Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2908",
        "created_at": "2026-08-15T14:11:31.376Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 17000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2907",
        "created_at": "2026-08-15T14:01:54.517Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2906",
        "created_at": "2026-08-15T13:55:54.802Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2905",
        "created_at": "2026-08-15T13:53:04.388Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2903",
        "created_at": "2026-08-15T13:41:39.931Z",
        "items": [
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2901",
        "created_at": "2026-08-15T13:33:43.932Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2900",
        "created_at": "2026-08-15T13:24:58.415Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2899",
        "created_at": "2026-08-15T13:15:45.716Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2898",
        "created_at": "2026-08-15T13:09:28.170Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2897",
        "created_at": "2026-08-15T13:09:20.959Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2896",
        "created_at": "2026-08-15T13:09:16.856Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2895",
        "created_at": "2026-08-15T13:04:00.984Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2894",
        "created_at": "2026-08-15T13:00:37.976Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2893",
        "created_at": "2026-08-15T12:58:33.462Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2892",
        "created_at": "2026-08-15T12:51:24.970Z",
        "items": [
          {
            "product_name": "Caffe Latte",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2891",
        "created_at": "2026-08-15T12:50:25.790Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 2,
            "price": 15000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2890",
        "created_at": "2026-08-15T12:49:01.900Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Chizzy",
            "quantity": 1,
            "price": 22000
          }
        ],
        "total_amount": 49000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2889",
        "created_at": "2026-08-15T12:42:47.264Z",
        "items": [
          {
            "product_name": "Mie goreng",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2888",
        "created_at": "2026-08-15T12:42:21.378Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2887",
        "created_at": "2026-08-15T12:42:15.181Z",
        "items": [
          {
            "product_name": "Nasi goreng special",
            "quantity": 2,
            "price": 23000
          }
        ],
        "total_amount": 46000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2886",
        "created_at": "2026-08-15T12:41:10.602Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2885",
        "created_at": "2026-08-15T12:40:47.720Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2884",
        "created_at": "2026-08-15T12:40:21.151Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2883",
        "created_at": "2026-08-15T12:37:39.821Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2881",
        "created_at": "2026-08-15T12:27:17.053Z",
        "items": [
          {
            "product_name": "Indomie kuah",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Nasi",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 17000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2880",
        "created_at": "2026-08-15T12:25:10.728Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2879",
        "created_at": "2026-08-15T12:19:44.002Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2878",
        "created_at": "2026-08-15T12:14:18.643Z",
        "items": [
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          }
        ],
        "total_amount": 23000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2877",
        "created_at": "2026-08-15T12:10:37.564Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 27000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2876",
        "created_at": "2026-08-15T12:10:21.454Z",
        "items": [
          {
            "product_name": "Indomie kuah",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Nasi",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 32000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2875",
        "created_at": "2026-08-15T12:08:13.979Z",
        "items": [
          {
            "product_name": "Matcha",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Indomie kuah",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 64000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2874",
        "created_at": "2026-08-15T12:03:32.938Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2873",
        "created_at": "2026-08-15T12:03:04.589Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Mie goreng",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 46000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2872",
        "created_at": "2026-08-15T11:51:59.402Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2871",
        "created_at": "2026-08-15T11:51:26.820Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2870",
        "created_at": "2026-08-15T11:49:53.486Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Pisang Cok-Ju",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2869",
        "created_at": "2026-08-15T11:43:47.994Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2868",
        "created_at": "2026-08-15T11:43:11.070Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2867",
        "created_at": "2026-08-15T11:38:34.269Z",
        "items": [
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Mie goreng special",
            "quantity": 2,
            "price": 23000
          },
          {
            "product_name": "Pisang keju",
            "quantity": 2,
            "price": 12000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 2,
            "price": 15000
          },
          {
            "product_name": "Mineral",
            "quantity": 2,
            "price": 5000
          },
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 178000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2866",
        "created_at": "2026-08-15T11:09:06.362Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2865",
        "created_at": "2026-08-14T15:10:18.152Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2864",
        "created_at": "2026-08-14T14:43:11.881Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 4,
            "price": 20000
          },
          {
            "product_name": "Mangga",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          },
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Teh",
            "quantity": 2,
            "price": 5000
          }
        ],
        "total_amount": 135000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2863",
        "created_at": "2026-08-14T13:47:26.032Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Americano",
            "quantity": 2,
            "price": 12000
          }
        ],
        "total_amount": 36000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2862",
        "created_at": "2026-08-14T13:34:28.614Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2860",
        "created_at": "2026-08-14T13:01:51.342Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 2,
            "price": 5000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2859",
        "created_at": "2026-08-14T12:44:50.988Z",
        "items": [
          {
            "product_name": "Chizzy",
            "quantity": 1,
            "price": 22000
          },
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 49000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2858",
        "created_at": "2026-08-14T12:41:57.488Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2856",
        "created_at": "2026-08-14T12:13:18.789Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Mie goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mineral",
            "quantity": 3,
            "price": 5000
          }
        ],
        "total_amount": 73000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2855",
        "created_at": "2026-08-14T12:11:15.895Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2854",
        "created_at": "2026-08-14T11:55:01.212Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 17000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2853",
        "created_at": "2026-08-14T11:48:09.537Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2852",
        "created_at": "2026-08-14T11:38:14.931Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2851",
        "created_at": "2026-08-14T11:36:49.615Z",
        "items": [
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 33000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2850",
        "created_at": "2026-08-14T11:35:01.069Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 2,
            "price": 15000
          },
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          }
        ],
        "total_amount": 88000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2849",
        "created_at": "2026-08-14T11:21:38.154Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 2,
            "price": 5000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2848",
        "created_at": "2026-08-14T11:09:23.715Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 38000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2847",
        "created_at": "2026-08-14T11:03:54.655Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 2,
            "price": 5000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2846",
        "created_at": "2026-08-14T11:00:38.424Z",
        "items": [
          {
            "product_name": "Chizzy",
            "quantity": 1,
            "price": 22000
          }
        ],
        "total_amount": 22000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2845",
        "created_at": "2026-08-14T11:00:15.711Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2844",
        "created_at": "2026-08-14T09:37:56.216Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2843",
        "created_at": "2026-08-13T15:01:37.462Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2842",
        "created_at": "2026-08-13T15:01:31.654Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 2,
            "price": 15000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          },
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 2,
            "price": 5000
          },
          {
            "product_name": "Teh",
            "quantity": 2,
            "price": 5000
          },
          {
            "product_name": "Vanny",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Nasi lalap",
            "quantity": 2,
            "price": 20000
          },
          {
            "product_name": "Nasgor Pagi",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 148000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2841",
        "created_at": "2026-08-13T13:55:53.848Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2840",
        "created_at": "2026-08-13T13:42:21.478Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 3,
            "price": 5000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2839",
        "created_at": "2026-08-13T13:26:40.008Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2838",
        "created_at": "2026-08-13T13:00:29.829Z",
        "items": [
          {
            "product_name": "Mie goreng",
            "quantity": 2,
            "price": 18000
          }
        ],
        "total_amount": 36000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2837",
        "created_at": "2026-08-13T12:59:03.527Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 25000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2836",
        "created_at": "2026-08-13T12:58:05.991Z",
        "items": [
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 23000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2835",
        "created_at": "2026-08-13T12:53:50.269Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 2,
            "price": 5000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2834",
        "created_at": "2026-08-13T12:38:41.680Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 2,
            "price": 10000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2833",
        "created_at": "2026-08-13T12:31:15.071Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2832",
        "created_at": "2026-08-13T12:26:03.297Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2831",
        "created_at": "2026-08-13T12:24:34.373Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2830",
        "created_at": "2026-08-13T12:24:07.488Z",
        "items": [
          {
            "product_name": "Karen",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2829",
        "created_at": "2026-08-13T12:23:31.639Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2828",
        "created_at": "2026-08-13T12:02:31.578Z",
        "items": [
          {
            "product_name": "Indomie kuah",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Nasi",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 32000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2827",
        "created_at": "2026-08-13T11:44:33.646Z",
        "items": [
          {
            "product_name": "Chizzy",
            "quantity": 1,
            "price": 22000
          }
        ],
        "total_amount": 22000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2826",
        "created_at": "2026-08-13T11:44:09.121Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2825",
        "created_at": "2026-08-13T11:35:58.986Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2824",
        "created_at": "2026-08-12T14:38:25.435Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2823",
        "created_at": "2026-08-12T14:03:47.909Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2822",
        "created_at": "2026-08-12T14:03:42.309Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Milo",
            "quantity": 2,
            "price": 15000
          },
          {
            "product_name": "Nasgor Pagi",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 65000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2821",
        "created_at": "2026-08-12T13:49:15.427Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2820",
        "created_at": "2026-08-12T13:33:47.318Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2819",
        "created_at": "2026-08-12T13:28:52.372Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2818",
        "created_at": "2026-08-12T13:20:47.322Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2817",
        "created_at": "2026-08-12T13:18:04.219Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 3,
            "price": 12000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 51000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2815",
        "created_at": "2026-08-12T13:00:39.157Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2813",
        "created_at": "2026-08-12T12:49:01.909Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2812",
        "created_at": "2026-08-12T12:33:22.567Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2810",
        "created_at": "2026-08-12T12:26:03.264Z",
        "items": [
          {
            "product_name": "Matcha",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 47000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2809",
        "created_at": "2026-08-12T12:21:11.814Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2808",
        "created_at": "2026-08-12T12:12:14.805Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          },
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 51000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2807",
        "created_at": "2026-08-12T12:07:07.524Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2806",
        "created_at": "2026-08-12T12:06:43.303Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2805",
        "created_at": "2026-08-12T12:03:26.102Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 2,
            "price": 5000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2804",
        "created_at": "2026-08-12T11:56:47.344Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2803",
        "created_at": "2026-08-11T14:55:19.930Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          },
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 2,
            "price": 5000
          },
          {
            "product_name": "Pisang coklat",
            "quantity": 2,
            "price": 12000
          }
        ],
        "total_amount": 44000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2802",
        "created_at": "2026-08-11T14:13:37.004Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          },
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2801",
        "created_at": "2026-08-11T14:13:23.790Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2800",
        "created_at": "2026-08-11T13:59:58.106Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 2,
            "price": 5000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2799",
        "created_at": "2026-08-11T13:58:04.033Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2798",
        "created_at": "2026-08-11T13:57:42.775Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2797",
        "created_at": "2026-08-11T13:54:57.216Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2796",
        "created_at": "2026-08-11T13:35:23.592Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 2,
            "price": 10000
          },
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 25000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2795",
        "created_at": "2026-08-11T13:35:14.677Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2794",
        "created_at": "2026-08-11T12:41:34.492Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2793",
        "created_at": "2026-08-11T12:36:23.374Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2792",
        "created_at": "2026-08-11T12:25:41.858Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2791",
        "created_at": "2026-08-11T12:13:14.593Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2790",
        "created_at": "2026-08-11T12:13:09.764Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2789",
        "created_at": "2026-08-11T12:13:04.314Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2788",
        "created_at": "2026-08-11T12:12:54.552Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          },
          {
            "product_name": "Naslap Pagi",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Mangga",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 75000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2787",
        "created_at": "2026-08-11T12:12:29.542Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 2,
            "price": 5000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2786",
        "created_at": "2026-08-11T12:12:22.970Z",
        "items": [
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2785",
        "created_at": "2026-08-11T12:12:09.586Z",
        "items": [
          {
            "product_name": "Pisang keju",
            "quantity": 2,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2784",
        "created_at": "2026-08-11T12:06:05.835Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2783",
        "created_at": "2026-08-11T12:05:31.697Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 17000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2782",
        "created_at": "2026-08-11T11:59:59.314Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 17000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2781",
        "created_at": "2026-08-11T11:53:25.107Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Indomie kuah",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Nasi",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 32000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2780",
        "created_at": "2026-08-11T11:50:37.230Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2779",
        "created_at": "2026-08-11T11:45:56.429Z",
        "items": [
          {
            "product_name": "Mie goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 40000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2778",
        "created_at": "2026-08-11T11:33:54.737Z",
        "items": [
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 2,
            "price": 5000
          },
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 53000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2777",
        "created_at": "2026-08-11T11:28:51.806Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2776",
        "created_at": "2026-08-11T11:28:33.251Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2775",
        "created_at": "2026-08-11T11:28:09.105Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2774",
        "created_at": "2026-08-11T11:27:40.100Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2773",
        "created_at": "2026-08-11T11:11:25.792Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          },
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 25000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2772",
        "created_at": "2026-08-10T14:25:35.349Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 2,
            "price": 5000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2771",
        "created_at": "2026-08-10T14:07:25.687Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2770",
        "created_at": "2026-08-10T13:52:02.978Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2769",
        "created_at": "2026-08-10T13:51:41.413Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2768",
        "created_at": "2026-08-10T13:30:09.357Z",
        "items": [
          {
            "product_name": "Mie goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 2,
            "price": 5000
          },
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Pisang keju",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 87000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2767",
        "created_at": "2026-08-10T13:29:30.062Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2766",
        "created_at": "2026-08-10T13:29:24.110Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2765",
        "created_at": "2026-08-10T13:29:16.575Z",
        "items": [
          {
            "product_name": "Naslap Pagi",
            "quantity": 2,
            "price": 15000
          },
          {
            "product_name": "Matcha",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 2,
            "price": 5000
          }
        ],
        "total_amount": 60000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2764",
        "created_at": "2026-08-10T13:28:57.044Z",
        "items": [
          {
            "product_name": "Mangga",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2763",
        "created_at": "2026-08-09T15:06:06.168Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2762",
        "created_at": "2026-08-09T15:00:19.468Z",
        "items": [
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          },
          {
            "product_name": "Teh",
            "quantity": 2,
            "price": 5000
          }
        ],
        "total_amount": 63000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2761",
        "created_at": "2026-08-09T14:18:15.706Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2760",
        "created_at": "2026-08-09T14:04:54.538Z",
        "items": [
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Pisang keju",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 59000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2759",
        "created_at": "2026-08-09T13:38:58.786Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2758",
        "created_at": "2026-08-09T13:03:52.215Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2757",
        "created_at": "2026-08-09T13:00:42.824Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2756",
        "created_at": "2026-08-09T12:55:09.430Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 2,
            "price": 10000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2755",
        "created_at": "2026-08-09T12:55:04.978Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2754",
        "created_at": "2026-08-09T12:54:57.693Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 2,
            "price": 5000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2753",
        "created_at": "2026-08-09T12:54:50.825Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Karen",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 35000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2752",
        "created_at": "2026-08-09T12:54:28.427Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2751",
        "created_at": "2026-08-09T12:54:20.698Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          },
          {
            "product_name": "Chizzy",
            "quantity": 1,
            "price": 22000
          }
        ],
        "total_amount": 32000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2750",
        "created_at": "2026-08-09T12:53:48.007Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Naga",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Nasi lalap",
            "quantity": 2,
            "price": 20000
          }
        ],
        "total_amount": 90000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2749",
        "created_at": "2026-08-09T12:53:16.431Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2748",
        "created_at": "2026-08-09T12:53:11.789Z",
        "items": [
          {
            "product_name": "Rotkar Cok-Ju",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Naslap Pagi",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mineral",
            "quantity": 2,
            "price": 5000
          },
          {
            "product_name": "Nasgor Pagi",
            "quantity": 2,
            "price": 15000
          },
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 82000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2747",
        "created_at": "2026-08-09T12:52:07.844Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2746",
        "created_at": "2026-08-09T12:51:58.069Z",
        "items": [
          {
            "product_name": "Nasgor Pagi",
            "quantity": 2,
            "price": 15000
          },
          {
            "product_name": "Naslap Pagi",
            "quantity": 2,
            "price": 15000
          },
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 2,
            "price": 5000
          },
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Ayam Goreng",
            "quantity": 5,
            "price": 10000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 165000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2745",
        "created_at": "2026-08-08T16:06:18.104Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2744",
        "created_at": "2026-08-08T15:49:31.749Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2743",
        "created_at": "2026-08-08T15:43:49.984Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 2,
            "price": 5000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 45000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2742",
        "created_at": "2026-08-08T15:43:10.406Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 2,
            "price": 5000
          },
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2741",
        "created_at": "2026-08-08T15:43:01.554Z",
        "items": [
          {
            "product_name": "Nasgor Pagi",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2740",
        "created_at": "2026-08-08T15:42:53.579Z",
        "items": [
          {
            "product_name": "Naslap Pagi",
            "quantity": 3,
            "price": 15000
          }
        ],
        "total_amount": 45000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2739",
        "created_at": "2026-08-08T15:42:46.761Z",
        "items": [
          {
            "product_name": "Naslap Pagi",
            "quantity": 4,
            "price": 15000
          }
        ],
        "total_amount": 60000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2738",
        "created_at": "2026-08-08T15:25:24.823Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2736",
        "created_at": "2026-08-08T15:22:54.297Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 2,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2735",
        "created_at": "2026-08-08T15:19:06.537Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 2,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2734",
        "created_at": "2026-08-08T15:01:31.053Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2733",
        "created_at": "2026-08-08T14:57:40.362Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Matcha",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Rotkar Cok-Ju",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 47000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2732",
        "created_at": "2026-08-08T14:46:00.913Z",
        "items": [
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2731",
        "created_at": "2026-08-08T14:41:37.329Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 2,
            "price": 10000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2730",
        "created_at": "2026-08-08T14:29:56.560Z",
        "items": [
          {
            "product_name": "indomie goreng",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2728",
        "created_at": "2026-08-08T14:20:18.230Z",
        "items": [
          {
            "product_name": "Pisang Cok-Ju",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 2,
            "price": 10000
          },
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Gorengan",
            "quantity": 5,
            "price": 2000
          },
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 85000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2727",
        "created_at": "2026-08-08T14:15:20.686Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2726",
        "created_at": "2026-08-08T14:11:09.355Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2725",
        "created_at": "2026-08-08T13:58:24.562Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2724",
        "created_at": "2026-08-08T13:58:18.877Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 2,
            "price": 5000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2723",
        "created_at": "2026-08-08T13:45:52.723Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2722",
        "created_at": "2026-08-08T13:42:09.697Z",
        "items": [
          {
            "product_name": "indomie goreng",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Nasi",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 17000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2721",
        "created_at": "2026-08-08T13:28:25.173Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2720",
        "created_at": "2026-08-08T13:24:35.982Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2719",
        "created_at": "2026-08-08T13:13:04.518Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2718",
        "created_at": "2026-08-08T13:05:34.060Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2717",
        "created_at": "2026-08-08T13:04:07.820Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Pisang keju",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 27000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2716",
        "created_at": "2026-08-08T12:55:50.832Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2715",
        "created_at": "2026-08-08T12:52:25.512Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2714",
        "created_at": "2026-08-08T12:52:11.014Z",
        "items": [
          {
            "product_name": "Taro",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2713",
        "created_at": "2026-08-08T12:51:59.865Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2712",
        "created_at": "2026-08-08T12:49:25.861Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 2,
            "price": 5000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2710",
        "created_at": "2026-08-08T12:37:34.450Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2709",
        "created_at": "2026-08-08T12:37:22.438Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2708",
        "created_at": "2026-08-08T12:31:28.851Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2707",
        "created_at": "2026-08-08T12:31:01.794Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Rotkar coklat",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Rotkar keju",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 44000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2706",
        "created_at": "2026-08-08T12:29:36.119Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2705",
        "created_at": "2026-08-08T12:29:08.385Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2704",
        "created_at": "2026-08-08T12:16:58.604Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2703",
        "created_at": "2026-08-08T12:12:06.871Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2702",
        "created_at": "2026-08-08T12:06:53.909Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2701",
        "created_at": "2026-08-08T12:05:49.774Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2700",
        "created_at": "2026-08-08T12:02:04.443Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2699",
        "created_at": "2026-08-08T11:50:53.872Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Rotkar coklat",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Rotkar keju",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 39000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2698",
        "created_at": "2026-08-08T11:50:23.435Z",
        "items": [
          {
            "product_name": "Rotkar keju",
            "quantity": 2,
            "price": 12000
          },
          {
            "product_name": "Pisang keju",
            "quantity": 2,
            "price": 12000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 2,
            "price": 15000
          },
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Mie goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          },
          {
            "product_name": "Mineral",
            "quantity": 2,
            "price": 5000
          }
        ],
        "total_amount": 179000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2697",
        "created_at": "2026-08-08T11:41:34.351Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2696",
        "created_at": "2026-08-08T11:38:09.902Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2695",
        "created_at": "2026-08-08T11:35:37.709Z",
        "items": [
          {
            "product_name": "Chizzy",
            "quantity": 1,
            "price": 22000
          }
        ],
        "total_amount": 22000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2694",
        "created_at": "2026-08-08T11:32:55.052Z",
        "items": [
          {
            "product_name": "Apel",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2693",
        "created_at": "2026-08-08T11:16:07.774Z",
        "items": [
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Nasi",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 48000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2692",
        "created_at": "2026-08-08T11:10:36.835Z",
        "items": [
          {
            "product_name": "Nasi goreng special",
            "quantity": 2,
            "price": 23000
          },
          {
            "product_name": "Naga",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 61000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2691",
        "created_at": "2026-08-08T09:34:57.002Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2690",
        "created_at": "2026-08-08T09:11:18.962Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2689",
        "created_at": "2026-08-08T04:40:31.981Z",
        "items": [
          {
            "product_name": "Gorengan",
            "quantity": 5,
            "price": 2000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2688",
        "created_at": "2026-08-08T04:32:31.276Z",
        "items": [
          {
            "product_name": "Gorengan",
            "quantity": 5,
            "price": 2000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2687",
        "created_at": "2026-08-08T02:18:09.698Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          }
        ],
        "total_amount": 40000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2686",
        "created_at": "2026-08-07T15:18:47.267Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2685",
        "created_at": "2026-08-07T15:18:43.621Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 2,
            "price": 10000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 59000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2684",
        "created_at": "2026-08-07T15:12:47.489Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 2,
            "price": 10000
          },
          {
            "product_name": "Mangga",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 50000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2683",
        "created_at": "2026-08-07T15:11:31.731Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 3,
            "price": 20000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 2,
            "price": 10000
          },
          {
            "product_name": "Pisang coklat",
            "quantity": 2,
            "price": 12000
          },
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 119000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2681",
        "created_at": "2026-08-07T15:09:02.455Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 2,
            "price": 10000
          },
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 64000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2680",
        "created_at": "2026-08-07T15:08:41.104Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 4,
            "price": 12000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          },
          {
            "product_name": "Karen",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 81000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2679",
        "created_at": "2026-08-07T15:06:36.254Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 4,
            "price": 12000
          },
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 63000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2678",
        "created_at": "2026-08-07T15:06:10.002Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 29000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2677",
        "created_at": "2026-08-07T15:05:38.618Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 39000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2676",
        "created_at": "2026-08-07T12:55:14.991Z",
        "items": [
          {
            "product_name": "Kentang goreng",
            "quantity": 2,
            "price": 15000
          },
          {
            "product_name": "Teh",
            "quantity": 3,
            "price": 5000
          },
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 60000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2675",
        "created_at": "2026-08-07T12:54:20.563Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2674",
        "created_at": "2026-08-07T12:52:35.409Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2673",
        "created_at": "2026-08-07T12:50:23.235Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2672",
        "created_at": "2026-08-07T12:50:14.025Z",
        "items": [
          {
            "product_name": "Pisang Cok-Ju",
            "quantity": 2,
            "price": 15000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 2,
            "price": 15000
          },
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 87000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2671",
        "created_at": "2026-08-07T12:48:11.146Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2669",
        "created_at": "2026-08-07T12:45:25.756Z",
        "items": [
          {
            "product_name": "Matcha",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 50000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2668",
        "created_at": "2026-08-07T12:44:58.557Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 2,
            "price": 5000
          },
          {
            "product_name": "Alpukat",
            "quantity": 2,
            "price": 15000
          },
          {
            "product_name": "Mie goreng special",
            "quantity": 2,
            "price": 23000
          }
        ],
        "total_amount": 86000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2667",
        "created_at": "2026-08-07T12:39:52.423Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2666",
        "created_at": "2026-08-07T12:33:00.464Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2665",
        "created_at": "2026-08-07T12:32:55.578Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 2,
            "price": 10000
          },
          {
            "product_name": "indomie goreng",
            "quantity": 2,
            "price": 12000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 64000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2664",
        "created_at": "2026-08-07T12:30:47.490Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2663",
        "created_at": "2026-08-07T12:30:43.163Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2662",
        "created_at": "2026-08-07T12:23:52.994Z",
        "items": [
          {
            "product_name": "Pisang Cok-Ju",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2661",
        "created_at": "2026-08-07T12:20:15.560Z",
        "items": [
          {
            "product_name": "Pisang coklat",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Pisang keju",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Apel",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Indomie kuah",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 71000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2660",
        "created_at": "2026-08-07T12:15:21.146Z",
        "items": [
          {
            "product_name": "Karen",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2659",
        "created_at": "2026-08-07T12:11:06.246Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 2,
            "price": 10000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2658",
        "created_at": "2026-08-07T12:09:18.979Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2657",
        "created_at": "2026-08-07T12:03:40.881Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2656",
        "created_at": "2026-08-07T11:56:21.596Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2655",
        "created_at": "2026-08-07T11:53:15.799Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2653",
        "created_at": "2026-08-07T11:45:25.738Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          },
          {
            "product_name": "Milky Nefo",
            "quantity": 2,
            "price": 15000
          }
        ],
        "total_amount": 40000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2652",
        "created_at": "2026-08-07T11:36:50.441Z",
        "items": [
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 46000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2651",
        "created_at": "2026-08-07T11:35:46.220Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2650",
        "created_at": "2026-08-07T11:32:29.442Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2649",
        "created_at": "2026-08-07T11:24:06.320Z",
        "items": [
          {
            "product_name": "Vanny",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2648",
        "created_at": "2026-08-07T11:23:39.142Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2647",
        "created_at": "2026-08-07T11:23:17.475Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2646",
        "created_at": "2026-08-06T14:34:20.154Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Naga",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2645",
        "created_at": "2026-08-06T14:02:22.384Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2644",
        "created_at": "2026-08-06T13:34:39.158Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2643",
        "created_at": "2026-08-06T13:20:39.477Z",
        "items": [
          {
            "product_name": "Milk",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2641",
        "created_at": "2026-08-06T13:18:41.596Z",
        "items": [
          {
            "product_name": "Vanny",
            "quantity": 2,
            "price": 18000
          }
        ],
        "total_amount": 36000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2640",
        "created_at": "2026-08-06T13:13:14.554Z",
        "items": [
          {
            "product_name": "Apel",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2639",
        "created_at": "2026-08-06T13:07:59.356Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2638",
        "created_at": "2026-08-06T13:06:38.697Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2637",
        "created_at": "2026-08-06T12:55:30.982Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2636",
        "created_at": "2026-08-06T12:45:59.526Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2635",
        "created_at": "2026-08-06T12:39:25.053Z",
        "items": [
          {
            "product_name": "Mangga",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2634",
        "created_at": "2026-08-06T12:38:08.463Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2633",
        "created_at": "2026-08-06T12:26:51.503Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Rotkar ovaltine",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 27000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2632",
        "created_at": "2026-08-06T12:24:29.023Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2631",
        "created_at": "2026-08-06T12:21:13.604Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 17000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2630",
        "created_at": "2026-08-06T12:16:30.005Z",
        "items": [
          {
            "product_name": "Apel",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2629",
        "created_at": "2026-08-06T12:03:40.314Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2628",
        "created_at": "2026-08-06T11:59:51.399Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2627",
        "created_at": "2026-08-06T11:52:28.344Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2626",
        "created_at": "2026-08-06T11:52:20.912Z",
        "items": [
          {
            "product_name": "Karen",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2625",
        "created_at": "2026-08-06T11:51:56.895Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2624",
        "created_at": "2026-08-06T11:51:45.773Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2623",
        "created_at": "2026-08-06T11:51:27.686Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 2,
            "price": 10000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2622",
        "created_at": "2026-08-06T11:18:32.490Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2621",
        "created_at": "2026-08-06T11:18:25.745Z",
        "items": [
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 28000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2620",
        "created_at": "2026-08-06T11:17:26.200Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 37000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2619",
        "created_at": "2026-08-06T11:17:03.964Z",
        "items": [
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Rotkar keju",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 35000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2618",
        "created_at": "2026-08-06T11:10:15.745Z",
        "items": [
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 48000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2617",
        "created_at": "2026-08-06T10:47:24.781Z",
        "items": [
          {
            "product_name": "Taro",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mineral",
            "quantity": 3,
            "price": 5000
          },
          {
            "product_name": "Nasi goreng special",
            "quantity": 2,
            "price": 23000
          },
          {
            "product_name": "Pisang keju",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 103000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2616",
        "created_at": "2026-08-05T15:01:08.918Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2615",
        "created_at": "2026-08-05T14:33:24.628Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2614",
        "created_at": "2026-08-05T14:00:25.508Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 2,
            "price": 12000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 36000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2613",
        "created_at": "2026-08-05T13:45:35.360Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2612",
        "created_at": "2026-08-05T13:20:37.000Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2611",
        "created_at": "2026-08-05T13:18:23.762Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2610",
        "created_at": "2026-08-05T13:15:41.517Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2609",
        "created_at": "2026-08-05T13:13:53.869Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2608",
        "created_at": "2026-08-05T13:12:54.422Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2607",
        "created_at": "2026-08-05T13:04:07.549Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2606",
        "created_at": "2026-08-05T12:53:31.896Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2605",
        "created_at": "2026-08-05T12:53:00.584Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2604",
        "created_at": "2026-08-05T12:47:18.591Z",
        "items": [
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2603",
        "created_at": "2026-08-05T12:43:41.947Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2602",
        "created_at": "2026-08-05T12:41:01.113Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2601",
        "created_at": "2026-08-05T12:40:07.797Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2600",
        "created_at": "2026-08-05T12:39:27.802Z",
        "items": [
          {
            "product_name": "Karen",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2599",
        "created_at": "2026-08-05T12:34:19.323Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2598",
        "created_at": "2026-08-05T12:28:20.031Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2596",
        "created_at": "2026-08-05T12:21:23.410Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2595",
        "created_at": "2026-08-05T12:12:04.395Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2594",
        "created_at": "2026-08-05T11:56:47.343Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          },
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 27000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2593",
        "created_at": "2026-08-05T11:56:35.053Z",
        "items": [
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 33000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2592",
        "created_at": "2026-08-05T11:56:18.997Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2591",
        "created_at": "2026-08-05T11:56:06.831Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 27000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2590",
        "created_at": "2026-08-05T11:55:54.835Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2589",
        "created_at": "2026-08-05T11:45:38.626Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2588",
        "created_at": "2026-08-05T11:45:25.857Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Rotkar coklat",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 39000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2587",
        "created_at": "2026-08-05T09:33:53.916Z",
        "items": [
          {
            "product_name": "Matcha",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 35000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2586",
        "created_at": "2026-08-04T14:40:56.353Z",
        "items": [
          {
            "product_name": "Rotkar keju",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 22000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2585",
        "created_at": "2026-08-04T13:59:11.925Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2584",
        "created_at": "2026-08-04T13:11:11.715Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2583",
        "created_at": "2026-08-04T13:06:51.067Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2582",
        "created_at": "2026-08-04T12:59:10.914Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2581",
        "created_at": "2026-08-04T12:59:04.041Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2580",
        "created_at": "2026-08-04T12:58:41.481Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2579",
        "created_at": "2026-08-04T12:58:29.080Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2578",
        "created_at": "2026-08-04T12:58:15.456Z",
        "items": [
          {
            "product_name": "Karen",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "indomie goreng",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2577",
        "created_at": "2026-08-04T12:52:20.439Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2576",
        "created_at": "2026-08-04T12:40:29.673Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2575",
        "created_at": "2026-08-04T12:33:39.835Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2574",
        "created_at": "2026-08-04T12:27:50.073Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2573",
        "created_at": "2026-08-04T12:20:54.395Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2572",
        "created_at": "2026-08-04T12:15:06.819Z",
        "items": [
          {
            "product_name": "indomie goreng",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 27000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2571",
        "created_at": "2026-08-04T12:14:12.237Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 34000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2570",
        "created_at": "2026-08-04T11:49:03.367Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 35000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2569",
        "created_at": "2026-08-04T11:46:16.819Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2568",
        "created_at": "2026-08-04T11:44:14.363Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2567",
        "created_at": "2026-08-04T11:43:57.630Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2566",
        "created_at": "2026-08-04T11:43:32.817Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2565",
        "created_at": "2026-08-04T11:41:15.564Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Apel",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Teh",
            "quantity": 4,
            "price": 5000
          },
          {
            "product_name": "Gorengan",
            "quantity": 10,
            "price": 2000
          },
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 100000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2564",
        "created_at": "2026-08-03T15:42:00.458Z",
        "items": [
          {
            "product_name": "Rotkar Cok-Ju",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2563",
        "created_at": "2026-08-03T15:41:46.404Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 2,
            "price": 15000
          },
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "indomie goreng",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 82000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2562",
        "created_at": "2026-08-03T15:40:58.291Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2561",
        "created_at": "2026-08-03T15:40:43.296Z",
        "items": [
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2560",
        "created_at": "2026-08-03T15:40:10.353Z",
        "items": [
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          }
        ],
        "total_amount": 23000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2559",
        "created_at": "2026-08-03T15:39:39.538Z",
        "items": [
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2558",
        "created_at": "2026-08-03T15:39:29.914Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 2,
            "price": 5000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2557",
        "created_at": "2026-08-03T15:39:23.340Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 2,
            "price": 15000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2556",
        "created_at": "2026-08-03T15:39:09.798Z",
        "items": [
          {
            "product_name": "Pisang keju",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2555",
        "created_at": "2026-08-03T15:38:51.469Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2554",
        "created_at": "2026-08-03T15:38:05.652Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2553",
        "created_at": "2026-08-03T15:37:58.319Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 2,
            "price": 10000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2552",
        "created_at": "2026-08-03T15:37:41.220Z",
        "items": [
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2551",
        "created_at": "2026-08-03T13:14:32.776Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2550",
        "created_at": "2026-08-03T13:10:19.743Z",
        "items": [
          {
            "product_name": "Pisang keju",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2549",
        "created_at": "2026-08-03T13:09:01.755Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2548",
        "created_at": "2026-08-03T13:08:52.726Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 25000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2547",
        "created_at": "2026-08-03T13:06:19.500Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 27000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2546",
        "created_at": "2026-08-03T13:05:35.619Z",
        "items": [
          {
            "product_name": "Pisang Cok-Ju",
            "quantity": 2,
            "price": 15000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2545",
        "created_at": "2026-08-03T13:04:20.536Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 2,
            "price": 15000
          },
          {
            "product_name": "Nasi Goreng",
            "quantity": 2,
            "price": 18000
          },
          {
            "product_name": "Mineral",
            "quantity": 2,
            "price": 5000
          }
        ],
        "total_amount": 76000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2544",
        "created_at": "2026-08-03T12:59:01.062Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 2,
            "price": 5000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mangga",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 40000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2543",
        "created_at": "2026-08-03T12:58:12.722Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2542",
        "created_at": "2026-08-03T12:47:48.290Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2541",
        "created_at": "2026-08-03T12:47:33.552Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2540",
        "created_at": "2026-08-03T12:46:22.666Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2539",
        "created_at": "2026-08-03T12:45:33.101Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2538",
        "created_at": "2026-08-03T12:45:29.902Z",
        "items": [
          {
            "product_name": "Apel",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2537",
        "created_at": "2026-08-03T12:44:50.297Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Pisang Cok-Ju",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 50000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2536",
        "created_at": "2026-08-03T12:39:34.616Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2534",
        "created_at": "2026-08-03T12:26:56.501Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2533",
        "created_at": "2026-08-03T12:19:30.730Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2532",
        "created_at": "2026-08-03T12:17:19.572Z",
        "items": [
          {
            "product_name": "Naga",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2531",
        "created_at": "2026-08-03T12:09:30.348Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          },
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2530",
        "created_at": "2026-08-03T11:56:31.762Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2529",
        "created_at": "2026-08-03T11:51:31.158Z",
        "items": [
          {
            "product_name": "Pisang keju",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2528",
        "created_at": "2026-08-03T11:48:32.475Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Indomie kuah",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 27000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2527",
        "created_at": "2026-08-03T11:47:57.435Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2526",
        "created_at": "2026-08-03T11:29:51.789Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 2,
            "price": 5000
          },
          {
            "product_name": "Nasi lalap",
            "quantity": 2,
            "price": 20000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 2,
            "price": 15000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 85000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2525",
        "created_at": "2026-08-03T11:28:42.504Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 22000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2524",
        "created_at": "2026-08-03T11:28:25.790Z",
        "items": [
          {
            "product_name": "Apel",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2523",
        "created_at": "2026-08-03T11:28:15.430Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 6,
            "price": 5000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2522",
        "created_at": "2026-08-03T11:28:05.226Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2521",
        "created_at": "2026-08-03T11:28:00.693Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 2,
            "price": 5000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2520",
        "created_at": "2026-08-02T14:59:44.117Z",
        "items": [
          {
            "product_name": "Mangga",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2519",
        "created_at": "2026-08-02T14:44:50.731Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2518",
        "created_at": "2026-08-02T14:41:45.929Z",
        "items": [
          {
            "product_name": "Mangga",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2517",
        "created_at": "2026-08-02T14:40:40.625Z",
        "items": [
          {
            "product_name": "Taro",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2516",
        "created_at": "2026-08-02T14:32:49.921Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2514",
        "created_at": "2026-08-02T14:10:25.143Z",
        "items": [
          {
            "product_name": "Rotkar coklat",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          },
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 37000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2513",
        "created_at": "2026-08-02T14:08:13.449Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2512",
        "created_at": "2026-08-02T13:55:18.643Z",
        "items": [
          {
            "product_name": "indomie goreng",
            "quantity": 2,
            "price": 12000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 29000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2511",
        "created_at": "2026-08-02T13:53:28.977Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2510",
        "created_at": "2026-08-02T13:46:06.132Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2509",
        "created_at": "2026-08-02T13:41:41.411Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2508",
        "created_at": "2026-08-02T13:17:49.022Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2507",
        "created_at": "2026-08-02T13:08:58.819Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2506",
        "created_at": "2026-08-02T12:46:12.854Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2505",
        "created_at": "2026-08-02T12:44:43.626Z",
        "items": [
          {
            "product_name": "Nasi Goreng",
            "quantity": 2,
            "price": 18000
          }
        ],
        "total_amount": 36000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2503",
        "created_at": "2026-08-02T12:40:53.079Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 2,
            "price": 10000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2502",
        "created_at": "2026-08-02T12:35:35.336Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2501",
        "created_at": "2026-08-02T12:09:09.575Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 2,
            "price": 12000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 36000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2500",
        "created_at": "2026-08-02T11:46:58.501Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2499",
        "created_at": "2026-08-02T11:46:34.673Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2498",
        "created_at": "2026-08-02T11:39:52.749Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2497",
        "created_at": "2026-08-02T11:35:52.192Z",
        "items": [
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2496",
        "created_at": "2026-08-02T11:05:34.988Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2495",
        "created_at": "2026-08-01T15:24:46.984Z",
        "items": [
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Rotkar coklat",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Mangga",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 52000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2494",
        "created_at": "2026-08-01T15:16:20.070Z",
        "items": [
          {
            "product_name": "Taro",
            "quantity": 2,
            "price": 15000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2493",
        "created_at": "2026-08-01T15:13:35.711Z",
        "items": [
          {
            "product_name": "Naga",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2492",
        "created_at": "2026-08-01T15:06:45.494Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2491",
        "created_at": "2026-08-01T15:04:55.249Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2490",
        "created_at": "2026-08-01T15:04:52.916Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2489",
        "created_at": "2026-08-01T15:00:00.230Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2488",
        "created_at": "2026-08-01T14:50:04.163Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 2,
            "price": 15000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2487",
        "created_at": "2026-08-01T14:47:51.199Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 3,
            "price": 15000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 2,
            "price": 15000
          }
        ],
        "total_amount": 87000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2486",
        "created_at": "2026-08-01T14:45:42.533Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2485",
        "created_at": "2026-08-01T14:23:04.754Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2484",
        "created_at": "2026-08-01T14:06:35.730Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2483",
        "created_at": "2026-08-01T13:53:00.144Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2482",
        "created_at": "2026-08-01T13:27:53.852Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2481",
        "created_at": "2026-08-01T13:13:08.746Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2480",
        "created_at": "2026-08-01T13:11:40.319Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2479",
        "created_at": "2026-08-01T13:09:11.435Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2478",
        "created_at": "2026-08-01T13:09:03.577Z",
        "items": [
          {
            "product_name": "Indomie kuah",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2477",
        "created_at": "2026-08-01T13:06:18.494Z",
        "items": [
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Rotkar Cok-Ju",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 43000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2476",
        "created_at": "2026-08-01T12:56:11.482Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2475",
        "created_at": "2026-08-01T12:53:32.794Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2474",
        "created_at": "2026-08-01T12:53:06.824Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2473",
        "created_at": "2026-08-01T12:46:23.607Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2472",
        "created_at": "2026-08-01T12:42:37.513Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2471",
        "created_at": "2026-08-01T12:39:09.505Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2470",
        "created_at": "2026-08-01T12:37:37.117Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 2,
            "price": 10000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2468",
        "created_at": "2026-08-01T12:30:46.895Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Indomie kuah",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Nasi",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 32000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2467",
        "created_at": "2026-08-01T12:23:04.354Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2466",
        "created_at": "2026-08-01T12:22:46.561Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2465",
        "created_at": "2026-08-01T12:10:38.049Z",
        "items": [
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 33000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2464",
        "created_at": "2026-08-01T12:08:39.775Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2463",
        "created_at": "2026-08-01T12:07:58.622Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2462",
        "created_at": "2026-08-01T11:56:50.069Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Mie goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 3,
            "price": 15000
          },
          {
            "product_name": "Rotkar coklat",
            "quantity": 2,
            "price": 12000
          },
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          },
          {
            "product_name": "Mineral",
            "quantity": 3,
            "price": 5000
          }
        ],
        "total_amount": 180000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2461",
        "created_at": "2026-08-01T11:48:14.716Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2460",
        "created_at": "2026-08-01T11:48:02.254Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2459",
        "created_at": "2026-08-01T11:41:50.406Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2458",
        "created_at": "2026-08-01T11:26:53.832Z",
        "items": [
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2457",
        "created_at": "2026-08-01T11:26:28.971Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2456",
        "created_at": "2026-08-01T11:26:11.351Z",
        "items": [
          {
            "product_name": "Vanny",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2455",
        "created_at": "2026-08-01T11:25:57.010Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2454",
        "created_at": "2026-08-01T11:07:43.393Z",
        "items": [
          {
            "product_name": "Vanny",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2453",
        "created_at": "2026-08-01T10:12:53.113Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          },
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 36000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2452",
        "created_at": "2026-07-31T15:31:58.522Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Nasi goreng special",
            "quantity": 2,
            "price": 23000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Mangga",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 111000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2451",
        "created_at": "2026-07-31T14:49:56.796Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2450",
        "created_at": "2026-07-31T14:33:49.115Z",
        "items": [
          {
            "product_name": "Matcha",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2449",
        "created_at": "2026-07-31T14:30:26.835Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2448",
        "created_at": "2026-07-31T14:30:09.549Z",
        "items": [
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mineral",
            "quantity": 2,
            "price": 5000
          }
        ],
        "total_amount": 25000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2447",
        "created_at": "2026-07-31T14:29:58.304Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 35000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2446",
        "created_at": "2026-07-31T14:16:06.556Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2445",
        "created_at": "2026-07-31T14:08:22.637Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Rotkar coklat",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 17000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2444",
        "created_at": "2026-07-31T13:52:41.915Z",
        "items": [
          {
            "product_name": "Mangga",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2443",
        "created_at": "2026-07-31T13:51:11.497Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2442",
        "created_at": "2026-07-31T13:50:36.137Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Mie goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 33000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2441",
        "created_at": "2026-07-31T13:39:28.937Z",
        "items": [
          {
            "product_name": "Karen",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2440",
        "created_at": "2026-07-31T13:38:55.644Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 27000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2439",
        "created_at": "2026-07-31T13:34:32.609Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2438",
        "created_at": "2026-07-31T13:19:08.096Z",
        "items": [
          {
            "product_name": "Karen",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 23000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2437",
        "created_at": "2026-07-31T13:18:55.018Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2436",
        "created_at": "2026-07-31T13:15:51.045Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2435",
        "created_at": "2026-07-31T13:08:34.761Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2434",
        "created_at": "2026-07-31T13:08:21.945Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2433",
        "created_at": "2026-07-31T13:05:10.660Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Rotkar Cok-Ju",
            "quantity": 2,
            "price": 15000
          },
          {
            "product_name": "Mix Platter",
            "quantity": 2,
            "price": 20000
          },
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 120000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2432",
        "created_at": "2026-07-31T12:59:41.755Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2431",
        "created_at": "2026-07-31T12:59:37.823Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2430",
        "created_at": "2026-07-31T12:54:13.295Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2429",
        "created_at": "2026-07-31T12:51:48.191Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2428",
        "created_at": "2026-07-31T12:51:30.276Z",
        "items": [
          {
            "product_name": "Rotkar coklat",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2425",
        "created_at": "2026-07-31T12:43:59.814Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2424",
        "created_at": "2026-07-31T12:41:31.343Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2423",
        "created_at": "2026-07-31T12:40:46.283Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 55000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2422",
        "created_at": "2026-07-31T12:37:25.407Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2421",
        "created_at": "2026-07-31T12:37:13.955Z",
        "items": [
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Apel",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 68000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2420",
        "created_at": "2026-07-31T12:30:41.812Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2419",
        "created_at": "2026-07-31T12:29:34.028Z",
        "items": [
          {
            "product_name": "Matcha",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2418",
        "created_at": "2026-07-31T12:28:49.747Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2417",
        "created_at": "2026-07-31T12:28:04.462Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2416",
        "created_at": "2026-07-31T12:27:50.252Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2415",
        "created_at": "2026-07-31T12:24:08.696Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2414",
        "created_at": "2026-07-31T12:21:44.394Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Rotkar coklat",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Rotkar keju",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 39000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2413",
        "created_at": "2026-07-31T12:17:47.536Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 3,
            "price": 5000
          },
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2412",
        "created_at": "2026-07-31T12:13:28.856Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2411",
        "created_at": "2026-07-31T12:08:30.948Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          },
          {
            "product_name": "Rotkar coklat",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 22000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2410",
        "created_at": "2026-07-31T12:04:22.101Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2409",
        "created_at": "2026-07-31T11:57:14.240Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2408",
        "created_at": "2026-07-31T11:56:06.714Z",
        "items": [
          {
            "product_name": "Mie goreng",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 46000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2407",
        "created_at": "2026-07-31T11:49:12.332Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2406",
        "created_at": "2026-07-31T11:46:58.628Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2405",
        "created_at": "2026-07-31T11:38:10.738Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2404",
        "created_at": "2026-07-31T11:36:58.308Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Rotkar keju",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 27000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2403",
        "created_at": "2026-07-31T11:33:20.634Z",
        "items": [
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2402",
        "created_at": "2026-07-31T11:25:38.632Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2401",
        "created_at": "2026-07-31T11:18:05.114Z",
        "items": [
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          }
        ],
        "total_amount": 23000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2400",
        "created_at": "2026-07-31T11:12:02.864Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Vanny",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 33000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2399",
        "created_at": "2026-07-31T10:33:25.879Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2398",
        "created_at": "2026-07-30T14:36:44.031Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "indomie goreng",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          }
        ],
        "total_amount": 40000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2397",
        "created_at": "2026-07-30T14:35:48.553Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2396",
        "created_at": "2026-07-30T14:16:58.373Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2395",
        "created_at": "2026-07-30T13:59:37.010Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2394",
        "created_at": "2026-07-30T13:54:15.029Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2393",
        "created_at": "2026-07-30T13:51:51.446Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2392",
        "created_at": "2026-07-30T13:51:25.249Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2391",
        "created_at": "2026-07-30T13:50:31.394Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2390",
        "created_at": "2026-07-30T13:32:31.428Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2389",
        "created_at": "2026-07-30T13:16:10.979Z",
        "items": [
          {
            "product_name": "Karen",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2388",
        "created_at": "2026-07-30T13:11:22.067Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2387",
        "created_at": "2026-07-30T13:11:12.511Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2386",
        "created_at": "2026-07-30T12:53:41.893Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2385",
        "created_at": "2026-07-30T12:47:03.492Z",
        "items": [
          {
            "product_name": "Karen",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2384",
        "created_at": "2026-07-30T12:46:15.579Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2383",
        "created_at": "2026-07-30T12:26:31.580Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2382",
        "created_at": "2026-07-30T12:21:03.893Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2381",
        "created_at": "2026-07-30T12:14:03.056Z",
        "items": [
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2380",
        "created_at": "2026-07-30T12:13:05.822Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2379",
        "created_at": "2026-07-30T12:12:12.769Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2378",
        "created_at": "2026-07-30T12:09:43.878Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2377",
        "created_at": "2026-07-30T12:09:01.365Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2376",
        "created_at": "2026-07-30T12:02:40.819Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2375",
        "created_at": "2026-07-30T11:55:42.973Z",
        "items": [
          {
            "product_name": "Taro",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2374",
        "created_at": "2026-07-30T11:49:11.900Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2373",
        "created_at": "2026-07-30T11:35:20.349Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2372",
        "created_at": "2026-07-30T11:35:06.988Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2371",
        "created_at": "2026-07-30T11:29:12.476Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2370",
        "created_at": "2026-07-30T11:22:32.177Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2369",
        "created_at": "2026-07-30T11:22:06.746Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 22000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2368",
        "created_at": "2026-07-30T11:02:14.915Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Nasi goreng special",
            "quantity": 2,
            "price": 23000
          }
        ],
        "total_amount": 56000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2367",
        "created_at": "2026-07-29T15:13:35.448Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2366",
        "created_at": "2026-07-29T14:51:20.226Z",
        "items": [
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2365",
        "created_at": "2026-07-29T14:50:49.064Z",
        "items": [
          {
            "product_name": "Mie goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 28000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2364",
        "created_at": "2026-07-29T14:26:25.362Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 2,
            "price": 10000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2363",
        "created_at": "2026-07-29T14:03:24.992Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2362",
        "created_at": "2026-07-29T14:03:17.506Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2361",
        "created_at": "2026-07-29T12:52:00.372Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2360",
        "created_at": "2026-07-29T12:48:02.762Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2359",
        "created_at": "2026-07-29T12:30:35.003Z",
        "items": [
          {
            "product_name": "Indomie kuah",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Apel",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 32000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2358",
        "created_at": "2026-07-29T12:11:29.737Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2357",
        "created_at": "2026-07-29T12:09:36.944Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2356",
        "created_at": "2026-07-29T12:09:01.597Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2355",
        "created_at": "2026-07-29T12:02:08.438Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2354",
        "created_at": "2026-07-29T11:49:36.391Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2353",
        "created_at": "2026-07-29T11:34:02.506Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2352",
        "created_at": "2026-07-29T11:33:21.709Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2351",
        "created_at": "2026-07-29T11:30:34.116Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2350",
        "created_at": "2026-07-29T11:30:20.580Z",
        "items": [
          {
            "product_name": "Mix Platter",
            "quantity": 2,
            "price": 20000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 45000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2349",
        "created_at": "2026-07-29T11:13:53.533Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2348",
        "created_at": "2026-07-28T14:47:29.341Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2347",
        "created_at": "2026-07-28T14:45:05.243Z",
        "items": [
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Apel",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 38000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2346",
        "created_at": "2026-07-28T14:21:19.856Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2345",
        "created_at": "2026-07-28T13:38:43.361Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2344",
        "created_at": "2026-07-28T13:38:34.540Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2343",
        "created_at": "2026-07-28T13:34:31.205Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2342",
        "created_at": "2026-07-28T13:14:07.288Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2341",
        "created_at": "2026-07-28T13:13:08.398Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2340",
        "created_at": "2026-07-28T13:03:47.521Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2338",
        "created_at": "2026-07-28T12:38:55.665Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2337",
        "created_at": "2026-07-28T12:25:32.766Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2336",
        "created_at": "2026-07-28T12:19:00.136Z",
        "items": [
          {
            "product_name": "Mangga",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2335",
        "created_at": "2026-07-28T11:50:17.714Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2334",
        "created_at": "2026-07-28T11:49:48.737Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2333",
        "created_at": "2026-07-28T11:49:26.787Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2332",
        "created_at": "2026-07-28T11:48:47.237Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2331",
        "created_at": "2026-07-28T11:46:20.959Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          },
          {
            "product_name": "Rotkar coklat",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 37000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2330",
        "created_at": "2026-07-28T11:33:40.958Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2329",
        "created_at": "2026-07-28T11:33:36.726Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2328",
        "created_at": "2026-07-28T11:20:21.088Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Nasi goreng special",
            "quantity": 2,
            "price": 23000
          }
        ],
        "total_amount": 56000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2327",
        "created_at": "2026-07-27T15:42:03.325Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2326",
        "created_at": "2026-07-27T15:41:50.864Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2324",
        "created_at": "2026-07-27T15:40:22.506Z",
        "items": [
          {
            "product_name": "Kentang goreng",
            "quantity": 2,
            "price": 15000
          },
          {
            "product_name": "indomie goreng",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Mangga",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 57000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2323",
        "created_at": "2026-07-27T15:40:01.363Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 2,
            "price": 10000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2322",
        "created_at": "2026-07-27T15:39:53.636Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2321",
        "created_at": "2026-07-27T15:39:43.427Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2320",
        "created_at": "2026-07-27T15:39:34.790Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2319",
        "created_at": "2026-07-27T15:39:27.341Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2318",
        "created_at": "2026-07-27T15:38:50.999Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2317",
        "created_at": "2026-07-27T15:38:45.901Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 25000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2316",
        "created_at": "2026-07-27T15:38:20.170Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2315",
        "created_at": "2026-07-27T15:38:12.798Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 47000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2314",
        "created_at": "2026-07-27T15:37:54.467Z",
        "items": [
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2313",
        "created_at": "2026-07-27T13:19:02.279Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2312",
        "created_at": "2026-07-27T13:18:10.402Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          },
          {
            "product_name": "Mineral",
            "quantity": 2,
            "price": 5000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2311",
        "created_at": "2026-07-27T13:11:30.153Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2310",
        "created_at": "2026-07-27T13:08:51.734Z",
        "items": [
          {
            "product_name": "Taro",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2309",
        "created_at": "2026-07-27T13:07:48.205Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2308",
        "created_at": "2026-07-27T12:54:35.922Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2307",
        "created_at": "2026-07-27T12:49:14.405Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2306",
        "created_at": "2026-07-27T12:44:20.672Z",
        "items": [
          {
            "product_name": "Karen",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Rotkar Cok-Ju",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 33000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2305",
        "created_at": "2026-07-27T12:42:24.282Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2304",
        "created_at": "2026-07-27T12:38:57.785Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2303",
        "created_at": "2026-07-27T12:38:28.103Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2302",
        "created_at": "2026-07-27T12:38:24.112Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2301",
        "created_at": "2026-07-27T12:31:59.767Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2300",
        "created_at": "2026-07-27T12:20:57.627Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 2,
            "price": 10000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2299",
        "created_at": "2026-07-26T14:30:31.963Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mineral",
            "quantity": 3,
            "price": 5000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2298",
        "created_at": "2026-07-26T14:30:13.226Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2297",
        "created_at": "2026-07-26T13:44:00.888Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2296",
        "created_at": "2026-07-26T13:43:46.438Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2295",
        "created_at": "2026-07-26T13:25:33.680Z",
        "items": [
          {
            "product_name": "Taro",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2294",
        "created_at": "2026-07-26T13:20:50.991Z",
        "items": [
          {
            "product_name": "indomie goreng",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2293",
        "created_at": "2026-07-26T13:17:55.393Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2292",
        "created_at": "2026-07-26T13:15:53.623Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2291",
        "created_at": "2026-07-26T13:15:44.987Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2290",
        "created_at": "2026-07-26T13:15:33.903Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2289",
        "created_at": "2026-07-26T12:21:21.351Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2288",
        "created_at": "2026-07-26T12:20:18.147Z",
        "items": [
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2287",
        "created_at": "2026-07-26T12:16:11.438Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2286",
        "created_at": "2026-07-26T12:07:00.841Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2285",
        "created_at": "2026-07-26T11:57:06.042Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 27000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2284",
        "created_at": "2026-07-26T11:40:13.613Z",
        "items": [
          {
            "product_name": "indomie goreng",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Rotkar coklat",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 29000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2283",
        "created_at": "2026-07-26T11:34:38.463Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 2,
            "price": 10000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2282",
        "created_at": "2026-07-26T11:29:21.596Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 27000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2281",
        "created_at": "2026-07-26T11:27:30.366Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Chizzy",
            "quantity": 1,
            "price": 22000
          }
        ],
        "total_amount": 27000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2280",
        "created_at": "2026-07-26T11:18:15.697Z",
        "items": [
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 43000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2279",
        "created_at": "2026-07-26T11:16:55.274Z",
        "items": [
          {
            "product_name": "Karen",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 48000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2278",
        "created_at": "2026-07-26T11:10:11.606Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2277",
        "created_at": "2026-07-25T15:29:13.435Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2276",
        "created_at": "2026-07-25T15:21:23.766Z",
        "items": [
          {
            "product_name": "Nasi goreng special",
            "quantity": 2,
            "price": 23000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 2,
            "price": 10000
          }
        ],
        "total_amount": 66000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2275",
        "created_at": "2026-07-25T14:38:37.965Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2274",
        "created_at": "2026-07-25T14:36:06.863Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2273",
        "created_at": "2026-07-25T14:34:17.014Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2272",
        "created_at": "2026-07-25T14:33:48.150Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          },
          {
            "product_name": "Karen",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 43000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2271",
        "created_at": "2026-07-25T14:29:49.712Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 2,
            "price": 10000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2270",
        "created_at": "2026-07-25T14:29:10.518Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2269",
        "created_at": "2026-07-25T14:25:33.579Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2268",
        "created_at": "2026-07-25T14:24:42.880Z",
        "items": [
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2267",
        "created_at": "2026-07-25T13:51:30.676Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2266",
        "created_at": "2026-07-25T13:40:55.935Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 2,
            "price": 5000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2265",
        "created_at": "2026-07-25T13:06:22.734Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2264",
        "created_at": "2026-07-25T13:05:25.651Z",
        "items": [
          {
            "product_name": "Nasi",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2263",
        "created_at": "2026-07-25T12:46:48.539Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2262",
        "created_at": "2026-07-25T12:41:57.425Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Indomie kuah",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 32000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2261",
        "created_at": "2026-07-25T12:38:31.305Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2260",
        "created_at": "2026-07-25T12:33:16.918Z",
        "items": [
          {
            "product_name": "Indomie kuah",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Nasi",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 17000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2259",
        "created_at": "2026-07-25T12:31:52.846Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2258",
        "created_at": "2026-07-25T12:31:35.745Z",
        "items": [
          {
            "product_name": "Kentang goreng",
            "quantity": 2,
            "price": 15000
          },
          {
            "product_name": "Indomie kuah",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Mie goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 90000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2257",
        "created_at": "2026-07-25T12:21:55.987Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 4,
            "price": 12000
          },
          {
            "product_name": "Rotkar keju",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Rotkar coklat",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 102000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2256",
        "created_at": "2026-07-25T12:10:46.852Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2255",
        "created_at": "2026-07-25T12:02:25.687Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Mie goreng",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 46000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2254",
        "created_at": "2026-07-25T11:58:01.536Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2253",
        "created_at": "2026-07-25T11:57:44.396Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2252",
        "created_at": "2026-07-25T11:54:04.517Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2251",
        "created_at": "2026-07-25T11:31:53.176Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2250",
        "created_at": "2026-07-25T11:29:38.640Z",
        "items": [
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 23000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2249",
        "created_at": "2026-07-25T11:28:27.686Z",
        "items": [
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Rotkar Cok-Ju",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 68000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2248",
        "created_at": "2026-07-25T11:25:46.258Z",
        "items": [
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2247",
        "created_at": "2026-07-25T11:23:08.197Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2246",
        "created_at": "2026-07-25T11:17:11.586Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2245",
        "created_at": "2026-07-25T11:09:30.520Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          },
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2244",
        "created_at": "2026-07-25T11:08:59.558Z",
        "items": [
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2243",
        "created_at": "2026-07-24T14:48:32.690Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2242",
        "created_at": "2026-07-24T14:48:09.344Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 2,
            "price": 10000
          },
          {
            "product_name": "Mangga",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Nasi",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "indomie goreng",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 100000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2241",
        "created_at": "2026-07-24T14:19:45.251Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 17000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2240",
        "created_at": "2026-07-24T14:06:37.125Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2239",
        "created_at": "2026-07-24T13:37:53.016Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2238",
        "created_at": "2026-07-24T13:37:47.421Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2237",
        "created_at": "2026-07-24T13:29:59.602Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2236",
        "created_at": "2026-07-24T13:23:51.332Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2235",
        "created_at": "2026-07-24T13:22:56.698Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2234",
        "created_at": "2026-07-24T13:22:33.454Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2233",
        "created_at": "2026-07-24T13:17:01.797Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2232",
        "created_at": "2026-07-24T13:16:52.555Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2231",
        "created_at": "2026-07-24T13:15:25.595Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2230",
        "created_at": "2026-07-24T13:14:35.778Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2229",
        "created_at": "2026-07-24T13:01:38.077Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2228",
        "created_at": "2026-07-24T12:41:33.051Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2227",
        "created_at": "2026-07-24T12:39:37.191Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 2,
            "price": 5000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2226",
        "created_at": "2026-07-24T12:39:11.584Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 2,
            "price": 10000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2225",
        "created_at": "2026-07-24T12:38:32.679Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 2,
            "price": 15000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2224",
        "created_at": "2026-07-24T12:29:30.657Z",
        "items": [
          {
            "product_name": "Nasi",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2223",
        "created_at": "2026-07-24T12:29:22.478Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2222",
        "created_at": "2026-07-24T12:22:58.527Z",
        "items": [
          {
            "product_name": "Apel",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2221",
        "created_at": "2026-07-24T12:22:23.410Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2220",
        "created_at": "2026-07-24T12:21:57.103Z",
        "items": [
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 38000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2219",
        "created_at": "2026-07-24T12:21:29.126Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Nasi goreng special",
            "quantity": 2,
            "price": 23000
          },
          {
            "product_name": "Matcha",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 106000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2218",
        "created_at": "2026-07-24T12:13:47.761Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 17000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2217",
        "created_at": "2026-07-24T12:13:16.538Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2216",
        "created_at": "2026-07-24T12:07:39.706Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Indomie kuah",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 27000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2215",
        "created_at": "2026-07-24T12:05:41.051Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2214",
        "created_at": "2026-07-24T12:04:54.580Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2213",
        "created_at": "2026-07-24T12:04:28.819Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2212",
        "created_at": "2026-07-24T12:04:03.061Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2211",
        "created_at": "2026-07-24T11:52:23.297Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2210",
        "created_at": "2026-07-24T11:48:34.752Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 22000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2209",
        "created_at": "2026-07-24T11:17:42.572Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2208",
        "created_at": "2026-07-24T11:17:33.977Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          },
          {
            "product_name": "indomie goreng",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Nasi",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 27000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2207",
        "created_at": "2026-07-24T11:16:38.417Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          }
        ],
        "total_amount": 43000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2206",
        "created_at": "2026-07-23T13:03:46.582Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2205",
        "created_at": "2026-07-23T13:02:41.116Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2204",
        "created_at": "2026-07-23T12:57:32.437Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          },
          {
            "product_name": "Rotkar coklat",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 51000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2203",
        "created_at": "2026-07-23T12:42:07.797Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2202",
        "created_at": "2026-07-23T12:40:52.020Z",
        "items": [
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2201",
        "created_at": "2026-07-23T12:39:11.120Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2200",
        "created_at": "2026-07-23T12:38:52.313Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2199",
        "created_at": "2026-07-23T12:26:34.594Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2198",
        "created_at": "2026-07-23T12:18:08.759Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2197",
        "created_at": "2026-07-23T12:06:55.585Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 37000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2196",
        "created_at": "2026-07-23T12:03:06.630Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 25000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2195",
        "created_at": "2026-07-23T11:28:18.158Z",
        "items": [
          {
            "product_name": "Kentang goreng",
            "quantity": 2,
            "price": 15000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2194",
        "created_at": "2026-07-23T11:27:09.541Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          }
        ],
        "total_amount": 28000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2193",
        "created_at": "2026-07-23T11:06:07.587Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2192",
        "created_at": "2026-07-23T11:05:46.594Z",
        "items": [
          {
            "product_name": "indomie goreng",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Nasi",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 17000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2191",
        "created_at": "2026-07-23T11:05:22.434Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          }
        ],
        "total_amount": 43000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2188",
        "created_at": "2026-07-23T09:53:26.930Z",
        "items": [
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2187",
        "created_at": "2026-07-23T09:33:44.148Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 57000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2186",
        "created_at": "2026-07-23T09:32:05.893Z",
        "items": [
          {
            "product_name": "Taro",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2185",
        "created_at": "2026-07-23T09:12:17.593Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2184",
        "created_at": "2026-07-23T09:11:41.741Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2183",
        "created_at": "2026-07-23T09:11:15.252Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2182",
        "created_at": "2026-07-22T15:57:22.881Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Indomie kuah",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 32000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2181",
        "created_at": "2026-07-22T14:51:12.364Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2180",
        "created_at": "2026-07-22T13:50:04.024Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2179",
        "created_at": "2026-07-22T13:49:57.803Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2178",
        "created_at": "2026-07-22T13:09:16.924Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2177",
        "created_at": "2026-07-22T12:31:18.975Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2176",
        "created_at": "2026-07-22T11:47:38.836Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 2,
            "price": 20000
          }
        ],
        "total_amount": 40000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2175",
        "created_at": "2026-07-22T11:24:15.049Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 47000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2174",
        "created_at": "2026-07-22T11:23:37.991Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2173",
        "created_at": "2026-07-22T11:18:45.011Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2172",
        "created_at": "2026-07-21T16:00:29.034Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 2,
            "price": 5000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2171",
        "created_at": "2026-07-21T15:04:18.295Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2170",
        "created_at": "2026-07-21T14:23:42.454Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2169",
        "created_at": "2026-07-21T14:16:11.146Z",
        "items": [
          {
            "product_name": "Mie goreng",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Teh",
            "quantity": 2,
            "price": 5000
          },
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          }
        ],
        "total_amount": 51000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2168",
        "created_at": "2026-07-21T14:15:26.032Z",
        "items": [
          {
            "product_name": "Karen",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "indomie goreng",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 50000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2167",
        "created_at": "2026-07-21T14:09:18.938Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2166",
        "created_at": "2026-07-21T14:01:52.778Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2165",
        "created_at": "2026-07-21T13:41:13.307Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2164",
        "created_at": "2026-07-21T13:31:14.398Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 2,
            "price": 10000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2163",
        "created_at": "2026-07-21T13:28:57.835Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 17000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2162",
        "created_at": "2026-07-21T13:26:53.451Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2161",
        "created_at": "2026-07-21T13:16:55.674Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2160",
        "created_at": "2026-07-21T13:16:22.979Z",
        "items": [
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Taro",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 33000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2159",
        "created_at": "2026-07-21T13:11:07.494Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          },
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 44000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2158",
        "created_at": "2026-07-21T13:05:48.361Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2157",
        "created_at": "2026-07-21T12:53:43.143Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2156",
        "created_at": "2026-07-21T12:53:39.333Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2155",
        "created_at": "2026-07-21T12:45:47.988Z",
        "items": [
          {
            "product_name": "Karen",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Rotkar Cok-Ju",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 53000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2154",
        "created_at": "2026-07-21T12:35:47.428Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Rotkar keju",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 27000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2153",
        "created_at": "2026-07-21T12:26:05.517Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2152",
        "created_at": "2026-07-21T12:25:03.838Z",
        "items": [
          {
            "product_name": "indomie goreng",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Nasi",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 17000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2151",
        "created_at": "2026-07-21T12:11:17.807Z",
        "items": [
          {
            "product_name": "indomie goreng",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2150",
        "created_at": "2026-07-21T11:51:21.415Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2149",
        "created_at": "2026-07-21T11:45:50.968Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2148",
        "created_at": "2026-07-21T11:42:06.554Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2147",
        "created_at": "2026-07-21T11:41:43.860Z",
        "items": [
          {
            "product_name": "Taro",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2146",
        "created_at": "2026-07-21T11:41:24.949Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2145",
        "created_at": "2026-07-21T11:37:55.591Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2144",
        "created_at": "2026-07-21T11:12:20.622Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Rotkar keju",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 27000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2143",
        "created_at": "2026-07-21T11:11:14.096Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2142",
        "created_at": "2026-07-21T11:10:59.794Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2141",
        "created_at": "2026-07-21T11:03:02.164Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Nasi lalap",
            "quantity": 2,
            "price": 20000
          },
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 65000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2140",
        "created_at": "2026-07-20T15:26:27.359Z",
        "items": [
          {
            "product_name": "Matcha",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 35000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2139",
        "created_at": "2026-07-20T13:11:18.258Z",
        "items": [
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2138",
        "created_at": "2026-07-20T13:08:13.218Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 2,
            "price": 10000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2137",
        "created_at": "2026-07-20T13:08:05.093Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2136",
        "created_at": "2026-07-20T12:37:14.637Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2135",
        "created_at": "2026-07-20T12:21:25.548Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2134",
        "created_at": "2026-07-20T12:15:37.060Z",
        "items": [
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2133",
        "created_at": "2026-07-20T09:49:36.557Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2132",
        "created_at": "2026-07-19T17:25:35.966Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2131",
        "created_at": "2026-07-19T17:20:06.145Z",
        "items": [
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 28000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2130",
        "created_at": "2026-07-19T16:37:58.420Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2129",
        "created_at": "2026-07-19T16:30:05.423Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2128",
        "created_at": "2026-07-19T16:00:33.459Z",
        "items": [
          {
            "product_name": "Karen",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2127",
        "created_at": "2026-07-19T15:22:54.520Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2126",
        "created_at": "2026-07-19T15:20:35.938Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2125",
        "created_at": "2026-07-19T15:02:10.236Z",
        "items": [
          {
            "product_name": "Taro",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2124",
        "created_at": "2026-07-19T15:01:23.919Z",
        "items": [
          {
            "product_name": "Kentang goreng",
            "quantity": 2,
            "price": 15000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2123",
        "created_at": "2026-07-19T15:01:13.917Z",
        "items": [
          {
            "product_name": "Rotkar coklat",
            "quantity": 2,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2122",
        "created_at": "2026-07-19T14:23:50.879Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 17000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2121",
        "created_at": "2026-07-19T14:10:22.877Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2120",
        "created_at": "2026-07-19T13:22:10.290Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2119",
        "created_at": "2026-07-19T13:13:31.815Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2118",
        "created_at": "2026-07-19T13:03:14.618Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2117",
        "created_at": "2026-07-19T13:01:19.324Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2116",
        "created_at": "2026-07-19T13:01:10.613Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 27000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2115",
        "created_at": "2026-07-19T12:42:46.309Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2114",
        "created_at": "2026-07-19T12:36:29.906Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2113",
        "created_at": "2026-07-19T12:30:31.076Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 40000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2112",
        "created_at": "2026-07-19T11:27:37.709Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2111",
        "created_at": "2026-07-19T10:29:07.707Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Matcha",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 32000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2110",
        "created_at": "2026-07-19T10:23:52.713Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2109",
        "created_at": "2026-07-19T10:23:41.705Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2107",
        "created_at": "2026-07-18T15:45:53.340Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 17000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2106",
        "created_at": "2026-07-18T15:26:13.087Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2105",
        "created_at": "2026-07-18T15:24:27.474Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2104",
        "created_at": "2026-07-18T14:44:13.361Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2103",
        "created_at": "2026-07-18T14:44:07.463Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2102",
        "created_at": "2026-07-18T14:41:40.398Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2101",
        "created_at": "2026-07-18T14:34:44.805Z",
        "items": [
          {
            "product_name": "Rotkar Cok-Ju",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2100",
        "created_at": "2026-07-18T14:14:53.984Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Rotkar coklat",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 39000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2099",
        "created_at": "2026-07-18T14:00:59.249Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2098",
        "created_at": "2026-07-18T13:57:59.628Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2096",
        "created_at": "2026-07-18T13:54:31.494Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2095",
        "created_at": "2026-07-18T13:43:51.707Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2094",
        "created_at": "2026-07-18T13:34:24.923Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 2,
            "price": 10000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2093",
        "created_at": "2026-07-18T13:33:52.080Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2092",
        "created_at": "2026-07-18T13:33:33.551Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2091",
        "created_at": "2026-07-18T13:32:47.791Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2090",
        "created_at": "2026-07-18T13:18:29.452Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2089",
        "created_at": "2026-07-18T13:17:18.314Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2088",
        "created_at": "2026-07-18T13:08:20.814Z",
        "items": [
          {
            "product_name": "indomie goreng",
            "quantity": 2,
            "price": 12000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 61000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2087",
        "created_at": "2026-07-18T13:05:49.787Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2086",
        "created_at": "2026-07-18T13:03:06.418Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2085",
        "created_at": "2026-07-18T12:54:31.442Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2084",
        "created_at": "2026-07-18T12:48:31.470Z",
        "items": [
          {
            "product_name": "Mie goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 55000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2083",
        "created_at": "2026-07-18T12:46:45.393Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2082",
        "created_at": "2026-07-18T12:46:10.186Z",
        "items": [
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2081",
        "created_at": "2026-07-18T12:42:25.296Z",
        "items": [
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 28000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2080",
        "created_at": "2026-07-18T12:41:00.149Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 35000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2079",
        "created_at": "2026-07-18T12:35:40.074Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 2,
            "price": 5000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2078",
        "created_at": "2026-07-18T12:29:10.001Z",
        "items": [
          {
            "product_name": "Rotkar coklat",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2077",
        "created_at": "2026-07-18T12:28:46.307Z",
        "items": [
          {
            "product_name": "Mie goreng",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 33000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2076",
        "created_at": "2026-07-18T12:22:41.720Z",
        "items": [
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 28000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2075",
        "created_at": "2026-07-18T12:15:14.529Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2074",
        "created_at": "2026-07-18T12:09:03.538Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mie goreng special",
            "quantity": 2,
            "price": 23000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 3,
            "price": 15000
          },
          {
            "product_name": "Rotkar coklat",
            "quantity": 2,
            "price": 12000
          },
          {
            "product_name": "Mineral",
            "quantity": 2,
            "price": 5000
          },
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          }
        ],
        "total_amount": 178000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2073",
        "created_at": "2026-07-18T12:04:11.270Z",
        "items": [
          {
            "product_name": "Indomie kuah",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Nasi",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 32000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2072",
        "created_at": "2026-07-18T11:30:30.097Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2071",
        "created_at": "2026-07-18T11:27:42.159Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2070",
        "created_at": "2026-07-18T11:22:30.455Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2069",
        "created_at": "2026-07-18T11:17:20.447Z",
        "items": [
          {
            "product_name": "Chizzy",
            "quantity": 1,
            "price": 22000
          }
        ],
        "total_amount": 22000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2068",
        "created_at": "2026-07-18T10:37:55.585Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2067",
        "created_at": "2026-07-18T10:29:35.081Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 2,
            "price": 5000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 25000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2066",
        "created_at": "2026-07-18T10:29:10.203Z",
        "items": [
          {
            "product_name": "Indomie kuah",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Mie goreng",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Teh",
            "quantity": 2,
            "price": 5000
          }
        ],
        "total_amount": 40000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2065",
        "created_at": "2026-07-18T10:28:43.137Z",
        "items": [
          {
            "product_name": "Nasi Goreng",
            "quantity": 2,
            "price": 18000
          },
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 46000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2064",
        "created_at": "2026-07-17T15:12:36.156Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 3,
            "price": 20000
          },
          {
            "product_name": "Nasi goreng special",
            "quantity": 2,
            "price": 23000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Rotkar Cok-Ju",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          },
          {
            "product_name": "Rotkar ovaltine",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 186000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2063",
        "created_at": "2026-07-17T15:05:25.067Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2062",
        "created_at": "2026-07-17T14:04:00.663Z",
        "items": [
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Nefo",
            "quantity": 3,
            "price": 12000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 74000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2061",
        "created_at": "2026-07-17T13:43:37.213Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2060",
        "created_at": "2026-07-17T13:38:32.855Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2058",
        "created_at": "2026-07-17T13:17:19.163Z",
        "items": [
          {
            "product_name": "Taro",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2057",
        "created_at": "2026-07-17T13:13:48.926Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2056",
        "created_at": "2026-07-17T13:03:48.478Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2055",
        "created_at": "2026-07-17T12:31:23.837Z",
        "items": [
          {
            "product_name": "Matcha",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 38000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2054",
        "created_at": "2026-07-17T12:26:04.600Z",
        "items": [
          {
            "product_name": "Mie goreng",
            "quantity": 3,
            "price": 18000
          },
          {
            "product_name": "Mineral",
            "quantity": 4,
            "price": 5000
          },
          {
            "product_name": "Teh",
            "quantity": 2,
            "price": 5000
          }
        ],
        "total_amount": 84000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2053",
        "created_at": "2026-07-17T12:19:42.881Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2052",
        "created_at": "2026-07-17T12:19:13.482Z",
        "items": [
          {
            "product_name": "Apel",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2051",
        "created_at": "2026-07-17T12:16:53.799Z",
        "items": [
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2050",
        "created_at": "2026-07-17T11:35:21.984Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2049",
        "created_at": "2026-07-17T11:34:09.504Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2048",
        "created_at": "2026-07-17T11:33:51.858Z",
        "items": [
          {
            "product_name": "Mie goreng special",
            "quantity": 2,
            "price": 23000
          },
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          }
        ],
        "total_amount": 69000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2047",
        "created_at": "2026-07-17T11:29:12.350Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2046",
        "created_at": "2026-07-17T11:29:05.511Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2045",
        "created_at": "2026-07-17T11:21:14.518Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2044",
        "created_at": "2026-07-17T11:19:30.823Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 35000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2043",
        "created_at": "2026-07-17T11:14:28.830Z",
        "items": [
          {
            "product_name": "Chizzy",
            "quantity": 1,
            "price": 22000
          }
        ],
        "total_amount": 22000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2042",
        "created_at": "2026-07-17T11:13:55.391Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2041",
        "created_at": "2026-07-16T15:59:13.463Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2040",
        "created_at": "2026-07-16T15:29:55.161Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2039",
        "created_at": "2026-07-16T15:18:16.583Z",
        "items": [
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2038",
        "created_at": "2026-07-16T14:49:24.032Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 3,
            "price": 5000
          },
          {
            "product_name": "Nasi",
            "quantity": 2,
            "price": 5000
          },
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Indomie kuah",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 72000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2037",
        "created_at": "2026-07-16T14:43:12.418Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 2,
            "price": 10000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2036",
        "created_at": "2026-07-16T14:19:34.364Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2035",
        "created_at": "2026-07-16T14:02:36.796Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2034",
        "created_at": "2026-07-16T13:48:44.605Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2033",
        "created_at": "2026-07-16T13:47:39.905Z",
        "items": [
          {
            "product_name": "indomie goreng",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2032",
        "created_at": "2026-07-16T13:41:00.479Z",
        "items": [
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 88000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2031",
        "created_at": "2026-07-16T13:26:01.678Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2030",
        "created_at": "2026-07-16T13:20:18.745Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 2,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2029",
        "created_at": "2026-07-16T13:20:12.392Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2028",
        "created_at": "2026-07-16T11:52:44.665Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2027",
        "created_at": "2026-07-16T11:43:23.050Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2026",
        "created_at": "2026-07-16T11:40:10.425Z",
        "items": [
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2025",
        "created_at": "2026-07-16T11:36:13.143Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2024",
        "created_at": "2026-07-16T11:17:58.077Z",
        "items": [
          {
            "product_name": "indomie goreng",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2023",
        "created_at": "2026-07-16T11:16:17.184Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2022",
        "created_at": "2026-07-16T11:15:54.532Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 40000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2021",
        "created_at": "2026-07-15T15:00:18.115Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2020",
        "created_at": "2026-07-15T14:46:17.232Z",
        "items": [
          {
            "product_name": "Indomie kuah",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Rotkar coklat",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2019",
        "created_at": "2026-07-15T14:10:08.334Z",
        "items": [
          {
            "product_name": "Indomie kuah",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 22000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2018",
        "created_at": "2026-07-15T13:47:45.855Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2017",
        "created_at": "2026-07-15T13:47:42.194Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2016",
        "created_at": "2026-07-15T13:40:36.677Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 2,
            "price": 10000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2015",
        "created_at": "2026-07-15T13:37:28.025Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 25000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2014",
        "created_at": "2026-07-15T13:28:44.244Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Rotkar coklat",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 42000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2013",
        "created_at": "2026-07-15T13:08:16.849Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2012",
        "created_at": "2026-07-15T12:35:34.182Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 2,
            "price": 5000
          },
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 28000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2011",
        "created_at": "2026-07-15T11:58:45.799Z",
        "items": [
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Rotkar keju",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 47000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2010",
        "created_at": "2026-07-15T11:13:30.124Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 38000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2009",
        "created_at": "2026-07-15T11:11:54.859Z",
        "items": [
          {
            "product_name": "Nasi Goreng",
            "quantity": 2,
            "price": 18000
          },
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 46000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2008",
        "created_at": "2026-07-15T10:17:06.099Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 2,
            "price": 5000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2007",
        "created_at": "2026-07-14T18:28:38.470Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2006",
        "created_at": "2026-07-14T18:25:45.423Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2005",
        "created_at": "2026-07-14T17:00:56.381Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2004",
        "created_at": "2026-07-14T16:57:23.933Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2003",
        "created_at": "2026-07-14T15:37:08.211Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 22000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2002",
        "created_at": "2026-07-14T15:07:41.824Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-2001",
        "created_at": "2026-07-14T14:54:01.812Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-2000",
        "created_at": "2026-07-14T14:51:08.458Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1999",
        "created_at": "2026-07-14T14:50:23.366Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1998",
        "created_at": "2026-07-14T13:34:09.930Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1997",
        "created_at": "2026-07-14T13:32:45.628Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1996",
        "created_at": "2026-07-14T13:28:26.975Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Rotkar keju",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1995",
        "created_at": "2026-07-14T13:24:46.459Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1994",
        "created_at": "2026-07-14T13:11:25.822Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1993",
        "created_at": "2026-07-14T13:06:41.779Z",
        "items": [
          {
            "product_name": "Chizzy",
            "quantity": 1,
            "price": 22000
          },
          {
            "product_name": "Indomie kuah",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 39000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1992",
        "created_at": "2026-07-14T13:04:17.201Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1991",
        "created_at": "2026-07-14T13:04:13.251Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1990",
        "created_at": "2026-07-14T13:00:43.301Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1989",
        "created_at": "2026-07-14T13:00:06.622Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1988",
        "created_at": "2026-07-14T12:54:47.698Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1987",
        "created_at": "2026-07-14T12:53:08.245Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1986",
        "created_at": "2026-07-14T12:46:09.149Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 27000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1985",
        "created_at": "2026-07-14T12:38:15.031Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1984",
        "created_at": "2026-07-14T12:27:18.224Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1983",
        "created_at": "2026-07-14T12:26:59.664Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 45000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1982",
        "created_at": "2026-07-14T12:17:29.805Z",
        "items": [
          {
            "product_name": "Nasi Goreng",
            "quantity": 2,
            "price": 18000
          }
        ],
        "total_amount": 36000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1981",
        "created_at": "2026-07-14T11:59:33.359Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          },
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1980",
        "created_at": "2026-07-14T11:54:08.321Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1979",
        "created_at": "2026-07-14T11:38:51.422Z",
        "items": [
          {
            "product_name": "Mangga",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 27000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1978",
        "created_at": "2026-07-14T11:19:19.012Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1977",
        "created_at": "2026-07-14T11:06:43.563Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1976",
        "created_at": "2026-07-14T09:46:48.399Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1975",
        "created_at": "2026-07-13T16:11:25.162Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1974",
        "created_at": "2026-07-13T15:03:56.690Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 3,
            "price": 5000
          },
          {
            "product_name": "Teh",
            "quantity": 2,
            "price": 5000
          },
          {
            "product_name": "Rotkar coklat",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Mangga",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 90000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1972",
        "created_at": "2026-07-13T14:21:19.714Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1971",
        "created_at": "2026-07-13T14:08:08.638Z",
        "items": [
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1970",
        "created_at": "2026-07-13T13:41:13.481Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 35000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1969",
        "created_at": "2026-07-13T13:24:28.666Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          },
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 25000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1968",
        "created_at": "2026-07-13T13:19:41.022Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1967",
        "created_at": "2026-07-13T12:50:40.729Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 2,
            "price": 10000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1966",
        "created_at": "2026-07-13T12:49:01.799Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1965",
        "created_at": "2026-07-13T12:33:27.783Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1964",
        "created_at": "2026-07-13T12:29:26.687Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1963",
        "created_at": "2026-07-13T12:28:52.863Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 40000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1962",
        "created_at": "2026-07-13T12:17:39.098Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1961",
        "created_at": "2026-07-13T12:00:45.292Z",
        "items": [
          {
            "product_name": "Nasi Goreng",
            "quantity": 2,
            "price": 18000
          },
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 56000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1960",
        "created_at": "2026-07-13T11:56:06.540Z",
        "items": [
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1959",
        "created_at": "2026-07-13T11:48:43.698Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1958",
        "created_at": "2026-07-13T11:36:28.406Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1957",
        "created_at": "2026-07-13T04:26:28.032Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1956",
        "created_at": "2026-07-12T15:50:08.854Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 2,
            "price": 5000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1955",
        "created_at": "2026-07-12T14:54:10.958Z",
        "items": [
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 28000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1954",
        "created_at": "2026-07-12T14:50:02.167Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 29000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1953",
        "created_at": "2026-07-12T14:14:41.322Z",
        "items": [
          {
            "product_name": "Mie goreng",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1952",
        "created_at": "2026-07-12T13:50:30.853Z",
        "items": [
          {
            "product_name": "Mocca",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1951",
        "created_at": "2026-07-12T13:45:29.278Z",
        "items": [
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1950",
        "created_at": "2026-07-12T13:41:54.538Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1949",
        "created_at": "2026-07-12T13:40:06.985Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1948",
        "created_at": "2026-07-12T13:33:58.260Z",
        "items": [
          {
            "product_name": "Taro",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 40000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1947",
        "created_at": "2026-07-12T13:21:18.228Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1946",
        "created_at": "2026-07-12T13:13:59.725Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1945",
        "created_at": "2026-07-12T13:13:27.892Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1944",
        "created_at": "2026-07-12T13:12:50.169Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1943",
        "created_at": "2026-07-12T12:56:21.628Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1942",
        "created_at": "2026-07-12T12:20:30.415Z",
        "items": [
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Rotkar keju",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 42000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1941",
        "created_at": "2026-07-11T16:02:30.251Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          },
          {
            "product_name": "Rotkar ovaltine",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 25000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1940",
        "created_at": "2026-07-11T15:39:43.618Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 17000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1939",
        "created_at": "2026-07-11T15:26:24.912Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1938",
        "created_at": "2026-07-11T15:23:07.099Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 3,
            "price": 12000
          },
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 68000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1937",
        "created_at": "2026-07-11T15:03:47.480Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1936",
        "created_at": "2026-07-11T14:53:19.259Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1934",
        "created_at": "2026-07-11T14:50:52.713Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Mie goreng",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 23000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1933",
        "created_at": "2026-07-11T14:49:37.008Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1932",
        "created_at": "2026-07-11T14:46:17.715Z",
        "items": [
          {
            "product_name": "Matcha",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 25000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1931",
        "created_at": "2026-07-11T14:45:53.573Z",
        "items": [
          {
            "product_name": "Mie goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Chizzy",
            "quantity": 1,
            "price": 22000
          }
        ],
        "total_amount": 50000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1930",
        "created_at": "2026-07-11T14:43:08.340Z",
        "items": [
          {
            "product_name": "Mie goreng special",
            "quantity": 1,
            "price": 23000
          }
        ],
        "total_amount": 23000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1927",
        "created_at": "2026-07-11T14:38:35.711Z",
        "items": [
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1926",
        "created_at": "2026-07-11T14:36:07.592Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1925",
        "created_at": "2026-07-11T14:35:10.680Z",
        "items": [
          {
            "product_name": "Indomie kuah",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1922",
        "created_at": "2026-07-11T14:28:59.783Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1921",
        "created_at": "2026-07-11T14:25:59.038Z",
        "items": [
          {
            "product_name": "Taro",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1920",
        "created_at": "2026-07-11T14:25:22.678Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1918",
        "created_at": "2026-07-11T14:14:22.771Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Matcha",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 40000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1917",
        "created_at": "2026-07-11T14:13:44.098Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1915",
        "created_at": "2026-07-11T14:06:58.117Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1914",
        "created_at": "2026-07-11T14:06:00.335Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 27000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1913",
        "created_at": "2026-07-11T14:03:08.308Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1912",
        "created_at": "2026-07-11T14:02:30.256Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1911",
        "created_at": "2026-07-11T14:01:15.446Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1910",
        "created_at": "2026-07-11T14:00:22.137Z",
        "items": [
          {
            "product_name": "Indomie kuah",
            "quantity": 2,
            "price": 12000
          },
          {
            "product_name": "Taro",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 54000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1909",
        "created_at": "2026-07-11T13:58:00.730Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1908",
        "created_at": "2026-07-11T13:54:47.890Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1907",
        "created_at": "2026-07-11T13:52:00.010Z",
        "items": [
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 38000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1906",
        "created_at": "2026-07-11T13:31:57.742Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1905",
        "created_at": "2026-07-11T13:28:07.879Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Matcha",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 55000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1904",
        "created_at": "2026-07-11T13:26:54.567Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 4,
            "price": 15000
          }
        ],
        "total_amount": 80000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1903",
        "created_at": "2026-07-11T13:17:18.306Z",
        "items": [
          {
            "product_name": "Matcha",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1901",
        "created_at": "2026-07-11T12:50:29.507Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1900",
        "created_at": "2026-07-11T12:49:58.189Z",
        "items": [
          {
            "product_name": "Rotkar keju",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 17000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1899",
        "created_at": "2026-07-11T12:45:24.647Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1898",
        "created_at": "2026-07-11T12:41:28.049Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1897",
        "created_at": "2026-07-11T12:34:44.039Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1896",
        "created_at": "2026-07-11T12:28:35.348Z",
        "items": [
          {
            "product_name": "Nasi goreng special",
            "quantity": 2,
            "price": 23000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 2,
            "price": 15000
          },
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mineral",
            "quantity": 2,
            "price": 5000
          },
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 116000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1895",
        "created_at": "2026-07-11T12:21:54.271Z",
        "items": [
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 33000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1894",
        "created_at": "2026-07-11T12:01:05.618Z",
        "items": [
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 28000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1893",
        "created_at": "2026-07-11T11:51:00.662Z",
        "items": [
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 25000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1892",
        "created_at": "2026-07-11T11:47:09.678Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1891",
        "created_at": "2026-07-11T11:46:28.384Z",
        "items": [
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 41000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1890",
        "created_at": "2026-07-11T11:27:07.429Z",
        "items": [
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 23000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1889",
        "created_at": "2026-07-11T11:12:54.460Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1888",
        "created_at": "2026-07-11T11:00:13.937Z",
        "items": [
          {
            "product_name": "Mie goreng",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1887",
        "created_at": "2026-07-11T10:58:59.025Z",
        "items": [
          {
            "product_name": "Mie goreng",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1886",
        "created_at": "2026-07-11T10:58:21.504Z",
        "items": [
          {
            "product_name": "Mie goreng",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1885",
        "created_at": "2026-07-11T10:58:05.013Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1884",
        "created_at": "2026-07-10T16:23:40.858Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1883",
        "created_at": "2026-07-10T15:37:09.082Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1882",
        "created_at": "2026-07-10T15:35:54.657Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Mangga",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          },
          {
            "product_name": "Rotkar ovaltine",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 101000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1881",
        "created_at": "2026-07-10T14:54:15.653Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1880",
        "created_at": "2026-07-10T14:47:20.795Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 3,
            "price": 5000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1879",
        "created_at": "2026-07-10T14:40:26.284Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1878",
        "created_at": "2026-07-10T14:35:08.664Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1877",
        "created_at": "2026-07-10T14:18:35.990Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1876",
        "created_at": "2026-07-10T14:17:49.411Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1875",
        "created_at": "2026-07-10T14:16:54.931Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1874",
        "created_at": "2026-07-10T14:06:55.799Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 2,
            "price": 10000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1873",
        "created_at": "2026-07-10T14:02:26.718Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1872",
        "created_at": "2026-07-10T13:57:30.048Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 2,
            "price": 5000
          },
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 67000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1871",
        "created_at": "2026-07-10T13:56:08.317Z",
        "items": [
          {
            "product_name": "Rotkar Cok-Ju",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1870",
        "created_at": "2026-07-10T13:55:31.264Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1869",
        "created_at": "2026-07-10T13:19:54.563Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1868",
        "created_at": "2026-07-10T13:13:47.557Z",
        "items": [
          {
            "product_name": "Chizzy",
            "quantity": 1,
            "price": 22000
          }
        ],
        "total_amount": 22000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1867",
        "created_at": "2026-07-10T13:00:55.195Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1865",
        "created_at": "2026-07-10T12:48:53.159Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1864",
        "created_at": "2026-07-10T12:45:15.752Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1863",
        "created_at": "2026-07-10T12:41:42.586Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1862",
        "created_at": "2026-07-10T12:34:57.646Z",
        "items": [
          {
            "product_name": "Mangga",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1861",
        "created_at": "2026-07-10T12:29:57.120Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1860",
        "created_at": "2026-07-10T12:28:16.654Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1859",
        "created_at": "2026-07-10T12:28:07.861Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1858",
        "created_at": "2026-07-10T12:23:43.563Z",
        "items": [
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 25000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1857",
        "created_at": "2026-07-10T12:17:01.720Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1856",
        "created_at": "2026-07-10T12:00:22.798Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1855",
        "created_at": "2026-07-10T11:56:50.929Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 22000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1854",
        "created_at": "2026-07-10T11:28:42.909Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 32000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1853",
        "created_at": "2026-07-09T15:16:56.697Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1852",
        "created_at": "2026-07-09T15:11:35.674Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1851",
        "created_at": "2026-07-09T15:04:30.052Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1850",
        "created_at": "2026-07-09T15:00:51.052Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1849",
        "created_at": "2026-07-09T15:00:33.659Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Mangga",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1848",
        "created_at": "2026-07-09T14:36:41.100Z",
        "items": [
          {
            "product_name": "Apel",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1847",
        "created_at": "2026-07-09T14:17:03.308Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1846",
        "created_at": "2026-07-09T13:38:38.606Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1845",
        "created_at": "2026-07-09T13:36:11.128Z",
        "items": [
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1844",
        "created_at": "2026-07-09T13:33:07.216Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1843",
        "created_at": "2026-07-09T13:26:13.156Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1842",
        "created_at": "2026-07-09T13:17:43.133Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1841",
        "created_at": "2026-07-09T13:17:31.441Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1840",
        "created_at": "2026-07-09T13:13:41.302Z",
        "items": [
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1839",
        "created_at": "2026-07-09T13:05:59.154Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1838",
        "created_at": "2026-07-09T13:05:38.767Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1837",
        "created_at": "2026-07-09T13:02:42.594Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1836",
        "created_at": "2026-07-09T12:41:10.962Z",
        "items": [
          {
            "product_name": "Chizzy",
            "quantity": 1,
            "price": 22000
          },
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 42000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1835",
        "created_at": "2026-07-09T12:34:26.684Z",
        "items": [
          {
            "product_name": "Mie goreng special",
            "quantity": 1,
            "price": 23000
          }
        ],
        "total_amount": 23000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1834",
        "created_at": "2026-07-09T12:03:42.428Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1833",
        "created_at": "2026-07-09T11:26:20.676Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1832",
        "created_at": "2026-07-09T11:10:26.752Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1831",
        "created_at": "2026-07-09T10:35:56.158Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1830",
        "created_at": "2026-07-08T14:59:30.869Z",
        "items": [
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mangga",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1829",
        "created_at": "2026-07-08T14:45:57.956Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1828",
        "created_at": "2026-07-08T14:45:38.748Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1827",
        "created_at": "2026-07-08T14:23:27.417Z",
        "items": [
          {
            "product_name": "Rotkar Cok-Ju",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1826",
        "created_at": "2026-07-08T14:16:19.121Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 29000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1825",
        "created_at": "2026-07-08T14:13:20.017Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1824",
        "created_at": "2026-07-08T13:53:49.754Z",
        "items": [
          {
            "product_name": "Nasi Goreng",
            "quantity": 2,
            "price": 18000
          }
        ],
        "total_amount": 36000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1823",
        "created_at": "2026-07-08T13:46:29.659Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 3,
            "price": 5000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1822",
        "created_at": "2026-07-08T13:38:50.378Z",
        "items": [
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1821",
        "created_at": "2026-07-08T13:37:58.712Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Apel",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 32000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1820",
        "created_at": "2026-07-08T13:20:13.224Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 2,
            "price": 5000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1819",
        "created_at": "2026-07-08T13:10:21.633Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1818",
        "created_at": "2026-07-08T13:07:56.549Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1817",
        "created_at": "2026-07-08T13:07:46.395Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1816",
        "created_at": "2026-07-08T13:04:24.758Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1815",
        "created_at": "2026-07-08T13:03:18.301Z",
        "items": [
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Naga",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 38000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1814",
        "created_at": "2026-07-08T13:02:56.968Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1813",
        "created_at": "2026-07-08T12:52:04.343Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 17000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1812",
        "created_at": "2026-07-08T12:51:48.832Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1811",
        "created_at": "2026-07-08T12:48:53.805Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1810",
        "created_at": "2026-07-08T12:36:34.546Z",
        "items": [
          {
            "product_name": "Kentang goreng",
            "quantity": 2,
            "price": 15000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1809",
        "created_at": "2026-07-08T12:13:18.168Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1808",
        "created_at": "2026-07-08T12:02:50.753Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1807",
        "created_at": "2026-07-08T11:47:38.095Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1806",
        "created_at": "2026-07-08T11:38:45.023Z",
        "items": [
          {
            "product_name": "Apel",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1805",
        "created_at": "2026-07-08T11:38:32.333Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 22000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1804",
        "created_at": "2026-07-08T11:32:34.060Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1803",
        "created_at": "2026-07-08T11:28:34.814Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1802",
        "created_at": "2026-07-08T11:28:18.519Z",
        "items": [
          {
            "product_name": "Karen",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1801",
        "created_at": "2026-07-08T11:26:42.423Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 45000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1800",
        "created_at": "2026-07-08T11:16:43.915Z",
        "items": [
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Mie goreng special",
            "quantity": 1,
            "price": 23000
          }
        ],
        "total_amount": 46000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1799",
        "created_at": "2026-07-08T11:16:36.221Z",
        "items": [
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 45000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1798",
        "created_at": "2026-07-08T11:09:21.891Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 27000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1797",
        "created_at": "2026-07-07T16:45:28.232Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1796",
        "created_at": "2026-07-07T16:41:39.074Z",
        "items": [
          {
            "product_name": "Taro",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1795",
        "created_at": "2026-07-07T16:40:52.392Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1794",
        "created_at": "2026-07-07T16:39:37.391Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1793",
        "created_at": "2026-07-07T16:27:50.215Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1792",
        "created_at": "2026-07-07T16:26:59.726Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1791",
        "created_at": "2026-07-07T16:26:38.202Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1790",
        "created_at": "2026-07-07T16:10:57.396Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1789",
        "created_at": "2026-07-07T15:47:42.203Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1788",
        "created_at": "2026-07-07T15:47:35.958Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1787",
        "created_at": "2026-07-07T15:19:49.321Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 27000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1786",
        "created_at": "2026-07-07T15:01:21.272Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 50000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1785",
        "created_at": "2026-07-07T14:45:17.285Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1784",
        "created_at": "2026-07-07T14:44:24.920Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1783",
        "created_at": "2026-07-07T14:31:48.783Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1782",
        "created_at": "2026-07-07T14:31:43.610Z",
        "items": [
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1781",
        "created_at": "2026-07-07T14:31:26.581Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1780",
        "created_at": "2026-07-07T14:31:01.328Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 2,
            "price": 5000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1779",
        "created_at": "2026-07-07T13:56:21.336Z",
        "items": [
          {
            "product_name": "Mie goreng special",
            "quantity": 1,
            "price": 23000
          }
        ],
        "total_amount": 23000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1778",
        "created_at": "2026-07-07T13:43:18.733Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1777",
        "created_at": "2026-07-07T13:35:10.826Z",
        "items": [
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1776",
        "created_at": "2026-07-07T13:22:04.212Z",
        "items": [
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1775",
        "created_at": "2026-07-07T13:05:10.977Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1774",
        "created_at": "2026-07-07T12:49:40.796Z",
        "items": [
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1773",
        "created_at": "2026-07-07T12:29:57.110Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Matcha",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Mie goreng special",
            "quantity": 1,
            "price": 23000
          }
        ],
        "total_amount": 63000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1772",
        "created_at": "2026-07-07T12:22:54.061Z",
        "items": [
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Teh",
            "quantity": 2,
            "price": 5000
          }
        ],
        "total_amount": 28000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1771",
        "created_at": "2026-07-07T12:18:34.057Z",
        "items": [
          {
            "product_name": "Taro",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1770",
        "created_at": "2026-07-07T12:17:51.636Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Rotkar Cok-Ju",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 35000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1769",
        "created_at": "2026-07-07T12:16:43.953Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 25000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1768",
        "created_at": "2026-07-07T12:12:21.758Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1767",
        "created_at": "2026-07-07T12:06:18.752Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1766",
        "created_at": "2026-07-07T11:58:35.344Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          },
          {
            "product_name": "Mie goreng special",
            "quantity": 2,
            "price": 23000
          }
        ],
        "total_amount": 56000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1765",
        "created_at": "2026-07-07T11:46:54.268Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1764",
        "created_at": "2026-07-07T11:45:58.674Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 25000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1763",
        "created_at": "2026-07-07T11:19:43.215Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1762",
        "created_at": "2026-07-07T11:19:21.254Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1761",
        "created_at": "2026-07-07T11:19:15.487Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1760",
        "created_at": "2026-07-06T15:01:12.138Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1759",
        "created_at": "2026-07-06T14:56:21.208Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 25000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1758",
        "created_at": "2026-07-06T14:56:07.606Z",
        "items": [
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Rotkar Cok-Ju",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 38000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1756",
        "created_at": "2026-07-06T13:48:36.785Z",
        "items": [
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          }
        ],
        "total_amount": 23000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1755",
        "created_at": "2026-07-06T13:35:17.874Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 2,
            "price": 10000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1754",
        "created_at": "2026-07-06T13:34:29.794Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1753",
        "created_at": "2026-07-06T13:14:26.725Z",
        "items": [
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          }
        ],
        "total_amount": 23000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1752",
        "created_at": "2026-07-06T13:05:52.749Z",
        "items": [
          {
            "product_name": "Karen",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1751",
        "created_at": "2026-07-06T12:59:23.092Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1750",
        "created_at": "2026-07-06T12:56:12.107Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1749",
        "created_at": "2026-07-06T12:50:40.986Z",
        "items": [
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Mie goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Teh",
            "quantity": 2,
            "price": 5000
          },
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 3,
            "price": 15000
          },
          {
            "product_name": "Mineral",
            "quantity": 3,
            "price": 5000
          }
        ],
        "total_amount": 131000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1748",
        "created_at": "2026-07-06T12:46:40.063Z",
        "items": [
          {
            "product_name": "Americano Lemonade",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1747",
        "created_at": "2026-07-06T12:46:05.126Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1746",
        "created_at": "2026-07-06T12:44:55.032Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1745",
        "created_at": "2026-07-06T12:44:24.899Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1744",
        "created_at": "2026-07-06T12:44:12.527Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 25000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1743",
        "created_at": "2026-07-06T12:41:06.989Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1742",
        "created_at": "2026-07-06T12:37:06.505Z",
        "items": [
          {
            "product_name": "Matcha",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1741",
        "created_at": "2026-07-06T12:32:11.517Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1740",
        "created_at": "2026-07-06T12:31:56.909Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1739",
        "created_at": "2026-07-06T12:22:54.332Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "indomie goreng",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Rotkar coklat",
            "quantity": 2,
            "price": 12000
          }
        ],
        "total_amount": 41000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1738",
        "created_at": "2026-07-06T12:12:37.939Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1737",
        "created_at": "2026-07-06T12:11:27.862Z",
        "items": [
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 38000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1736",
        "created_at": "2026-07-06T12:07:09.903Z",
        "items": [
          {
            "product_name": "Rotkar keju",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1734",
        "created_at": "2026-07-06T12:05:26.621Z",
        "items": [
          {
            "product_name": "Rotkar keju",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 17000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1733",
        "created_at": "2026-07-06T11:58:33.587Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1732",
        "created_at": "2026-07-06T11:56:36.909Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1731",
        "created_at": "2026-07-06T11:53:24.215Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1730",
        "created_at": "2026-07-06T11:47:29.495Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1729",
        "created_at": "2026-07-06T11:46:32.600Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1727",
        "created_at": "2026-07-06T11:40:23.711Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1726",
        "created_at": "2026-07-06T11:24:49.046Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1725",
        "created_at": "2026-07-06T10:52:05.709Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1724",
        "created_at": "2026-07-05T15:26:10.457Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1723",
        "created_at": "2026-07-05T15:04:01.294Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1722",
        "created_at": "2026-07-05T15:03:32.454Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1721",
        "created_at": "2026-07-05T14:56:10.031Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1720",
        "created_at": "2026-07-05T14:49:15.837Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1719",
        "created_at": "2026-07-05T14:46:53.463Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Mie goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 63000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1718",
        "created_at": "2026-07-05T14:36:41.042Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1717",
        "created_at": "2026-07-05T14:36:12.220Z",
        "items": [
          {
            "product_name": "Mangga",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 25000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1716",
        "created_at": "2026-07-05T14:30:04.636Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1715",
        "created_at": "2026-07-05T14:13:21.601Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1714",
        "created_at": "2026-07-05T14:02:46.553Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 2,
            "price": 5000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1713",
        "created_at": "2026-07-05T13:59:09.520Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1712",
        "created_at": "2026-07-05T13:58:52.116Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1711",
        "created_at": "2026-07-05T13:39:53.650Z",
        "items": [
          {
            "product_name": "Chizzy",
            "quantity": 1,
            "price": 22000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 27000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1710",
        "created_at": "2026-07-05T13:25:43.164Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1709",
        "created_at": "2026-07-05T13:19:28.098Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1708",
        "created_at": "2026-07-05T13:18:55.541Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1707",
        "created_at": "2026-07-05T13:18:44.114Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1706",
        "created_at": "2026-07-05T13:14:19.142Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1705",
        "created_at": "2026-07-05T13:07:17.237Z",
        "items": [
          {
            "product_name": "Matcha",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1704",
        "created_at": "2026-07-05T13:01:02.332Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1703",
        "created_at": "2026-07-05T12:54:57.910Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 29000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1702",
        "created_at": "2026-07-05T12:53:52.691Z",
        "items": [
          {
            "product_name": "Chizzy",
            "quantity": 2,
            "price": 22000
          }
        ],
        "total_amount": 44000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1701",
        "created_at": "2026-07-05T12:50:25.732Z",
        "items": [
          {
            "product_name": "Kentang goreng",
            "quantity": 3,
            "price": 15000
          },
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 100000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1700",
        "created_at": "2026-07-05T12:42:44.880Z",
        "items": [
          {
            "product_name": "Karen",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1699",
        "created_at": "2026-07-05T12:28:19.536Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1698",
        "created_at": "2026-07-05T12:27:28.221Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1697",
        "created_at": "2026-07-05T12:22:19.576Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1696",
        "created_at": "2026-07-05T12:21:45.189Z",
        "items": [
          {
            "product_name": "Chizzy",
            "quantity": 1,
            "price": 22000
          }
        ],
        "total_amount": 22000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1694",
        "created_at": "2026-07-05T12:20:00.917Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1693",
        "created_at": "2026-07-05T12:11:28.039Z",
        "items": [
          {
            "product_name": "Mangga",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1692",
        "created_at": "2026-07-05T12:10:46.136Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1691",
        "created_at": "2026-07-05T12:10:36.024Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1690",
        "created_at": "2026-07-05T11:51:18.316Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 3,
            "price": 5000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1689",
        "created_at": "2026-07-05T11:43:25.328Z",
        "items": [
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1688",
        "created_at": "2026-07-05T11:43:03.190Z",
        "items": [
          {
            "product_name": "Americano Lemonade",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1687",
        "created_at": "2026-07-05T11:09:14.160Z",
        "items": [
          {
            "product_name": "Nasi Goreng",
            "quantity": 2,
            "price": 18000
          },
          {
            "product_name": "Mie goreng special",
            "quantity": 2,
            "price": 23000
          }
        ],
        "total_amount": 82000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1686",
        "created_at": "2026-07-05T10:52:13.280Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1685",
        "created_at": "2026-07-04T15:51:05.991Z",
        "items": [
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1684",
        "created_at": "2026-07-04T15:45:21.982Z",
        "items": [
          {
            "product_name": "Nasi goreng special",
            "quantity": 3,
            "price": 23000
          },
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Rotkar Cok-Ju",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 109000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1683",
        "created_at": "2026-07-04T15:36:35.464Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1682",
        "created_at": "2026-07-04T15:33:05.999Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mangga",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1681",
        "created_at": "2026-07-04T15:21:59.237Z",
        "items": [
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1679",
        "created_at": "2026-07-04T14:36:05.933Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1678",
        "created_at": "2026-07-04T14:34:11.670Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1677",
        "created_at": "2026-07-04T14:31:53.819Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1676",
        "created_at": "2026-07-04T14:29:44.485Z",
        "items": [
          {
            "product_name": "Taro",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1675",
        "created_at": "2026-07-04T14:28:46.571Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1674",
        "created_at": "2026-07-04T14:27:30.745Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1673",
        "created_at": "2026-07-04T14:15:46.286Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 2,
            "price": 15000
          }
        ],
        "total_amount": 54000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1672",
        "created_at": "2026-07-04T14:15:22.867Z",
        "items": [
          {
            "product_name": "Taro",
            "quantity": 2,
            "price": 15000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1671",
        "created_at": "2026-07-04T14:13:50.253Z",
        "items": [
          {
            "product_name": "Vanny",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1670",
        "created_at": "2026-07-04T14:12:58.911Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1668",
        "created_at": "2026-07-04T14:02:13.926Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Mangga",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 39000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1666",
        "created_at": "2026-07-04T14:00:03.563Z",
        "items": [
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 40000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1665",
        "created_at": "2026-07-04T13:53:24.004Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1664",
        "created_at": "2026-07-04T13:47:16.416Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1663",
        "created_at": "2026-07-04T13:46:45.454Z",
        "items": [
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1662",
        "created_at": "2026-07-04T13:44:03.631Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1661",
        "created_at": "2026-07-04T13:42:34.729Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1660",
        "created_at": "2026-07-04T13:39:00.585Z",
        "items": [
          {
            "product_name": "Rotkar coklat",
            "quantity": 3,
            "price": 12000
          }
        ],
        "total_amount": 36000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1659",
        "created_at": "2026-07-04T13:37:27.361Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1658",
        "created_at": "2026-07-04T13:37:16.652Z",
        "items": [
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1657",
        "created_at": "2026-07-04T13:36:31.075Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 17000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1656",
        "created_at": "2026-07-04T13:30:42.551Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1655",
        "created_at": "2026-07-04T13:28:37.053Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 2,
            "price": 5000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1654",
        "created_at": "2026-07-04T13:02:25.186Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1653",
        "created_at": "2026-07-04T13:02:06.361Z",
        "items": [
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          }
        ],
        "total_amount": 23000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1652",
        "created_at": "2026-07-04T12:57:30.309Z",
        "items": [
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 47000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1651",
        "created_at": "2026-07-04T12:48:21.010Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 50000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1650",
        "created_at": "2026-07-04T12:44:29.865Z",
        "items": [
          {
            "product_name": "Apel",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1649",
        "created_at": "2026-07-04T12:41:46.110Z",
        "items": [
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1648",
        "created_at": "2026-07-04T12:40:12.933Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1647",
        "created_at": "2026-07-04T12:40:06.136Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1646",
        "created_at": "2026-07-04T12:36:50.607Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1645",
        "created_at": "2026-07-04T12:30:57.690Z",
        "items": [
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Mie goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 51000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1644",
        "created_at": "2026-07-04T12:24:17.213Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1643",
        "created_at": "2026-07-04T12:21:12.952Z",
        "items": [
          {
            "product_name": "Americano Lemonade",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1642",
        "created_at": "2026-07-04T12:10:45.428Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1641",
        "created_at": "2026-07-04T12:06:26.828Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 3,
            "price": 5000
          },
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1640",
        "created_at": "2026-07-04T12:04:08.922Z",
        "items": [
          {
            "product_name": "Vanny",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 35000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1639",
        "created_at": "2026-07-04T12:03:08.664Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1638",
        "created_at": "2026-07-04T12:02:41.669Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Mie goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Rotkar coklat",
            "quantity": 2,
            "price": 12000
          },
          {
            "product_name": "Rotkar Cok-Ju",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 3,
            "price": 15000
          },
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Naga",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mineral",
            "quantity": 3,
            "price": 5000
          },
          {
            "product_name": "Americano Lemonade",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Indomie kuah",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 222000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1636",
        "created_at": "2026-07-04T11:12:15.422Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1635",
        "created_at": "2026-07-04T11:12:05.970Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1634",
        "created_at": "2026-07-04T08:38:41.998Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1633",
        "created_at": "2026-07-04T08:35:29.434Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 42000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1632",
        "created_at": "2026-07-03T15:41:54.622Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1631",
        "created_at": "2026-07-03T15:41:48.209Z",
        "items": [
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 35000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1630",
        "created_at": "2026-07-03T15:06:51.539Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1629",
        "created_at": "2026-07-03T14:55:41.533Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 3,
            "price": 5000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1628",
        "created_at": "2026-07-03T14:33:33.310Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1627",
        "created_at": "2026-07-03T14:32:48.091Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 17000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1625",
        "created_at": "2026-07-03T14:20:19.047Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Rotkar coklat",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 2,
            "price": 10000
          },
          {
            "product_name": "Mangga",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Apel",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 158000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1624",
        "created_at": "2026-07-03T14:10:54.893Z",
        "items": [
          {
            "product_name": "Americano Lemonade",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1623",
        "created_at": "2026-07-03T14:08:50.393Z",
        "items": [
          {
            "product_name": "Taro",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Matcha",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 50000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1622",
        "created_at": "2026-07-03T14:07:34.341Z",
        "items": [
          {
            "product_name": "Apel",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 45000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1621",
        "created_at": "2026-07-03T13:56:39.524Z",
        "items": [
          {
            "product_name": "indomie goreng",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1620",
        "created_at": "2026-07-03T13:56:34.642Z",
        "items": [
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1619",
        "created_at": "2026-07-03T13:21:06.896Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1618",
        "created_at": "2026-07-03T13:18:16.077Z",
        "items": [
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1616",
        "created_at": "2026-07-03T13:06:15.059Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1614",
        "created_at": "2026-07-03T12:50:00.683Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1611",
        "created_at": "2026-07-03T12:39:55.590Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1610",
        "created_at": "2026-07-03T12:39:38.210Z",
        "items": [
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1609",
        "created_at": "2026-07-03T12:33:28.727Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1608",
        "created_at": "2026-07-03T12:31:52.634Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          },
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 28000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1607",
        "created_at": "2026-07-03T12:22:11.864Z",
        "items": [
          {
            "product_name": "Matcha",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1606",
        "created_at": "2026-07-03T12:21:58.288Z",
        "items": [
          {
            "product_name": "Mangga",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1605",
        "created_at": "2026-07-03T12:21:24.485Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1604",
        "created_at": "2026-07-03T12:19:37.268Z",
        "items": [
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Matcha",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 43000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1603",
        "created_at": "2026-07-03T12:05:40.985Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1601",
        "created_at": "2026-07-03T11:20:01.210Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1600",
        "created_at": "2026-07-02T16:05:44.895Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1599",
        "created_at": "2026-07-02T15:23:46.012Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1598",
        "created_at": "2026-07-02T15:23:37.018Z",
        "items": [
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Mie goreng",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Mangga",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 94000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1597",
        "created_at": "2026-07-02T15:10:32.855Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 27000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1596",
        "created_at": "2026-07-02T15:10:22.901Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1595",
        "created_at": "2026-07-02T14:45:39.088Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1594",
        "created_at": "2026-07-02T14:26:10.476Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1593",
        "created_at": "2026-07-02T14:25:55.655Z",
        "items": [
          {
            "product_name": "Mangga",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1592",
        "created_at": "2026-07-02T14:24:38.706Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 2,
            "price": 5000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1591",
        "created_at": "2026-07-02T14:23:40.299Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1590",
        "created_at": "2026-07-02T14:23:03.272Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 2,
            "price": 5000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1589",
        "created_at": "2026-07-02T14:21:28.779Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 2,
            "price": 5000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 25000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1588",
        "created_at": "2026-07-02T14:20:57.987Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1587",
        "created_at": "2026-07-02T14:20:42.783Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1586",
        "created_at": "2026-07-02T14:17:52.141Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 32000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1585",
        "created_at": "2026-07-02T14:05:31.248Z",
        "items": [
          {
            "product_name": "Matcha",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1584",
        "created_at": "2026-07-02T14:03:10.161Z",
        "items": [
          {
            "product_name": "Taro",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1583",
        "created_at": "2026-07-02T14:03:01.182Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1582",
        "created_at": "2026-07-02T13:56:19.239Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1581",
        "created_at": "2026-07-02T13:54:15.486Z",
        "items": [
          {
            "product_name": "Indomie kuah",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1580",
        "created_at": "2026-07-02T13:53:45.321Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1579",
        "created_at": "2026-07-02T13:27:52.445Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1578",
        "created_at": "2026-07-02T13:04:11.142Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1577",
        "created_at": "2026-07-02T13:04:03.269Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1576",
        "created_at": "2026-07-02T12:54:47.978Z",
        "items": [
          {
            "product_name": "Chizzy",
            "quantity": 1,
            "price": 22000
          }
        ],
        "total_amount": 22000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1575",
        "created_at": "2026-07-02T12:51:04.962Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1573",
        "created_at": "2026-07-02T12:45:09.103Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1572",
        "created_at": "2026-07-02T12:36:11.118Z",
        "items": [
          {
            "product_name": "Americano Lemonade",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1571",
        "created_at": "2026-07-02T12:35:33.470Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1570",
        "created_at": "2026-07-02T12:24:17.798Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1569",
        "created_at": "2026-07-02T12:16:00.997Z",
        "items": [
          {
            "product_name": "Americano Lemonade",
            "quantity": 2,
            "price": 15000
          },
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 50000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1568",
        "created_at": "2026-07-02T12:02:42.258Z",
        "items": [
          {
            "product_name": "Kentang goreng",
            "quantity": 3,
            "price": 15000
          },
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 80000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1567",
        "created_at": "2026-07-02T11:37:49.869Z",
        "items": [
          {
            "product_name": "Rotkar coklat",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1566",
        "created_at": "2026-07-02T11:22:49.721Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          }
        ],
        "total_amount": 73000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1565",
        "created_at": "2026-07-02T10:52:40.211Z",
        "items": [
          {
            "product_name": "indomie goreng",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1564",
        "created_at": "2026-07-01T15:26:41.504Z",
        "items": [
          {
            "product_name": "Karen",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1563",
        "created_at": "2026-07-01T15:25:49.183Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1562",
        "created_at": "2026-07-01T14:44:05.494Z",
        "items": [
          {
            "product_name": "Mie goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 58000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1561",
        "created_at": "2026-07-01T14:33:31.159Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1560",
        "created_at": "2026-07-01T13:48:17.273Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1559",
        "created_at": "2026-07-01T13:44:38.804Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1558",
        "created_at": "2026-07-01T13:06:28.930Z",
        "items": [
          {
            "product_name": "Mangga",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1557",
        "created_at": "2026-07-01T13:00:56.848Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 27000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1556",
        "created_at": "2026-07-01T12:49:58.423Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1555",
        "created_at": "2026-07-01T12:49:48.010Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1554",
        "created_at": "2026-07-01T12:48:15.766Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1553",
        "created_at": "2026-07-01T12:23:38.826Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1552",
        "created_at": "2026-07-01T12:23:30.897Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1551",
        "created_at": "2026-07-01T12:23:16.800Z",
        "items": [
          {
            "product_name": "Kentang goreng",
            "quantity": 3,
            "price": 15000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 65000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1550",
        "created_at": "2026-07-01T12:13:42.303Z",
        "items": [
          {
            "product_name": "Rotkar Cok-Ju",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Rotkar ovaltine",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1549",
        "created_at": "2026-07-01T12:03:09.225Z",
        "items": [
          {
            "product_name": "Chizzy",
            "quantity": 1,
            "price": 22000
          },
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 37000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1548",
        "created_at": "2026-07-01T12:01:47.518Z",
        "items": [
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1547",
        "created_at": "2026-07-01T11:49:12.918Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1546",
        "created_at": "2026-07-01T11:45:38.851Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1545",
        "created_at": "2026-07-01T11:41:45.868Z",
        "items": [
          {
            "product_name": "indomie goreng",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 17000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1544",
        "created_at": "2026-07-01T11:39:12.836Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1543",
        "created_at": "2026-07-01T11:28:16.842Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1542",
        "created_at": "2026-07-01T11:28:00.929Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Rotkar coklat",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 50000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1541",
        "created_at": "2026-07-01T11:21:15.604Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1540",
        "created_at": "2026-07-01T11:20:24.626Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 50000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1539",
        "created_at": "2026-07-01T11:18:46.188Z",
        "items": [
          {
            "product_name": "Americano Lemonade",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 27000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1538",
        "created_at": "2026-07-01T10:22:01.377Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1537",
        "created_at": "2026-07-01T09:58:27.221Z",
        "items": [
          {
            "product_name": "Karen",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1536",
        "created_at": "2026-06-30T15:27:07.256Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1535",
        "created_at": "2026-06-30T15:03:18.293Z",
        "items": [
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Mangga",
            "quantity": 2,
            "price": 15000
          },
          {
            "product_name": "Rotkar ovaltine",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 68000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1534",
        "created_at": "2026-06-30T14:59:46.917Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1533",
        "created_at": "2026-06-30T14:36:45.503Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1532",
        "created_at": "2026-06-30T13:43:13.158Z",
        "items": [
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 23000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1531",
        "created_at": "2026-06-30T13:41:38.069Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          }
        ],
        "total_amount": 38000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1530",
        "created_at": "2026-06-30T13:40:22.126Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1529",
        "created_at": "2026-06-30T13:26:44.985Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1528",
        "created_at": "2026-06-30T13:06:53.683Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1527",
        "created_at": "2026-06-30T13:04:25.777Z",
        "items": [
          {
            "product_name": "Chizzy",
            "quantity": 1,
            "price": 22000
          }
        ],
        "total_amount": 22000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1526",
        "created_at": "2026-06-30T12:58:12.790Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 39000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1525",
        "created_at": "2026-06-30T12:47:31.498Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1524",
        "created_at": "2026-06-30T12:46:20.093Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 17000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1523",
        "created_at": "2026-06-30T12:39:37.128Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1522",
        "created_at": "2026-06-30T12:37:35.673Z",
        "items": [
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1521",
        "created_at": "2026-06-30T12:36:18.360Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1520",
        "created_at": "2026-06-30T12:27:26.288Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1519",
        "created_at": "2026-06-30T12:22:11.992Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1518",
        "created_at": "2026-06-30T12:20:11.243Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1517",
        "created_at": "2026-06-30T12:14:42.093Z",
        "items": [
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Mineral",
            "quantity": 2,
            "price": 5000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 45000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1516",
        "created_at": "2026-06-30T12:08:47.506Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1515",
        "created_at": "2026-06-30T12:07:32.004Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1514",
        "created_at": "2026-06-30T11:53:40.442Z",
        "items": [
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1513",
        "created_at": "2026-06-30T11:45:42.822Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1512",
        "created_at": "2026-06-30T11:34:10.965Z",
        "items": [
          {
            "product_name": "Matcha",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1511",
        "created_at": "2026-06-30T11:26:32.527Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1510",
        "created_at": "2026-06-30T11:21:47.492Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1509",
        "created_at": "2026-06-30T09:59:08.722Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1508",
        "created_at": "2026-06-29T15:42:27.923Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1506",
        "created_at": "2026-06-29T15:25:22.751Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1505",
        "created_at": "2026-06-29T15:02:21.761Z",
        "items": [
          {
            "product_name": "Matcha",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 32000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1504",
        "created_at": "2026-06-29T14:59:49.603Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 65000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1503",
        "created_at": "2026-06-29T14:33:11.814Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1502",
        "created_at": "2026-06-29T14:16:37.149Z",
        "items": [
          {
            "product_name": "Mie goreng",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1501",
        "created_at": "2026-06-29T13:37:22.348Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1500",
        "created_at": "2026-06-29T13:36:32.724Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1499",
        "created_at": "2026-06-29T13:04:59.661Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1498",
        "created_at": "2026-06-29T13:02:40.488Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1497",
        "created_at": "2026-06-29T13:01:56.973Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 2,
            "price": 10000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1496",
        "created_at": "2026-06-29T12:41:50.302Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1495",
        "created_at": "2026-06-29T12:32:22.802Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1494",
        "created_at": "2026-06-29T12:31:55.243Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1493",
        "created_at": "2026-06-29T12:21:45.656Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1492",
        "created_at": "2026-06-29T12:21:33.905Z",
        "items": [
          {
            "product_name": "Mie goreng special",
            "quantity": 2,
            "price": 23000
          },
          {
            "product_name": "Mie goreng",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 64000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1491",
        "created_at": "2026-06-29T12:16:59.830Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1490",
        "created_at": "2026-06-29T12:15:57.005Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1489",
        "created_at": "2026-06-29T12:14:33.707Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1488",
        "created_at": "2026-06-29T12:10:48.582Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1487",
        "created_at": "2026-06-29T12:05:36.963Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1486",
        "created_at": "2026-06-29T11:51:25.366Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1485",
        "created_at": "2026-06-29T11:50:13.104Z",
        "items": [
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 35000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1484",
        "created_at": "2026-06-29T11:45:25.941Z",
        "items": [
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1483",
        "created_at": "2026-06-29T11:37:36.057Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1482",
        "created_at": "2026-06-29T11:37:19.499Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1481",
        "created_at": "2026-06-29T11:36:43.468Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1480",
        "created_at": "2026-06-29T11:25:56.421Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          }
        ],
        "total_amount": 38000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1479",
        "created_at": "2026-06-29T11:23:08.774Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1478",
        "created_at": "2026-06-29T11:22:28.162Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1477",
        "created_at": "2026-06-29T11:07:39.038Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1476",
        "created_at": "2026-06-29T09:40:00.187Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1475",
        "created_at": "2026-06-28T14:39:39.361Z",
        "items": [
          {
            "product_name": "Mangga",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Mie goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Rotkar ovaltine",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 88000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1474",
        "created_at": "2026-06-28T14:36:24.662Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1473",
        "created_at": "2026-06-28T13:58:57.759Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1472",
        "created_at": "2026-06-28T13:58:43.806Z",
        "items": [
          {
            "product_name": "indomie goreng",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1471",
        "created_at": "2026-06-28T13:56:47.032Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1469",
        "created_at": "2026-06-28T13:55:15.359Z",
        "items": [
          {
            "product_name": "Taro",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1468",
        "created_at": "2026-06-28T13:53:55.335Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1467",
        "created_at": "2026-06-28T13:47:37.840Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Mie goreng",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 23000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1466",
        "created_at": "2026-06-28T13:44:56.023Z",
        "items": [
          {
            "product_name": "Matcha",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 32000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1465",
        "created_at": "2026-06-28T13:40:24.211Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1464",
        "created_at": "2026-06-28T13:37:56.171Z",
        "items": [
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 23000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1462",
        "created_at": "2026-06-28T13:32:38.405Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1461",
        "created_at": "2026-06-28T13:28:57.206Z",
        "items": [
          {
            "product_name": "Mie goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 38000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1460",
        "created_at": "2026-06-28T13:04:12.494Z",
        "items": [
          {
            "product_name": "Vanny",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1459",
        "created_at": "2026-06-28T12:46:39.076Z",
        "items": [
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 50000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1458",
        "created_at": "2026-06-28T12:45:56.356Z",
        "items": [
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 35000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1457",
        "created_at": "2026-06-28T12:40:17.810Z",
        "items": [
          {
            "product_name": "Rotkar coklat",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1456",
        "created_at": "2026-06-28T12:34:56.759Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1455",
        "created_at": "2026-06-28T12:30:49.358Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1454",
        "created_at": "2026-06-28T12:28:48.779Z",
        "items": [
          {
            "product_name": "Indomie kuah",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1453",
        "created_at": "2026-06-28T12:25:15.349Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1452",
        "created_at": "2026-06-28T12:25:09.398Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1451",
        "created_at": "2026-06-28T12:18:34.708Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1450",
        "created_at": "2026-06-28T12:06:36.263Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1449",
        "created_at": "2026-06-28T11:56:06.100Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1448",
        "created_at": "2026-06-28T11:52:00.240Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1447",
        "created_at": "2026-06-27T17:00:32.368Z",
        "items": [
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1446",
        "created_at": "2026-06-27T16:59:28.977Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1445",
        "created_at": "2026-06-27T16:00:47.437Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1443",
        "created_at": "2026-06-27T15:58:18.799Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 39000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1442",
        "created_at": "2026-06-27T15:35:24.696Z",
        "items": [
          {
            "product_name": "Mie goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Mix Platter",
            "quantity": 2,
            "price": 20000
          },
          {
            "product_name": "Rotkar Cok-Ju",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Naga",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 2,
            "price": 10000
          },
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 133000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1441",
        "created_at": "2026-06-27T14:55:07.161Z",
        "items": [
          {
            "product_name": "Indomie kuah",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1440",
        "created_at": "2026-06-27T14:44:41.682Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1439",
        "created_at": "2026-06-27T14:36:59.583Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 17000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1438",
        "created_at": "2026-06-27T14:36:01.928Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 2,
            "price": 5000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1437",
        "created_at": "2026-06-27T14:13:37.570Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 25000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1436",
        "created_at": "2026-06-27T14:08:17.271Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1435",
        "created_at": "2026-06-27T14:04:49.056Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 27000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1434",
        "created_at": "2026-06-27T13:58:53.357Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1433",
        "created_at": "2026-06-27T13:57:55.126Z",
        "items": [
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          }
        ],
        "total_amount": 23000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1432",
        "created_at": "2026-06-27T13:56:53.966Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Rotkar Cok-Ju",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 63000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1431",
        "created_at": "2026-06-27T13:17:29.711Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1429",
        "created_at": "2026-06-27T13:12:40.877Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1428",
        "created_at": "2026-06-27T12:56:26.796Z",
        "items": [
          {
            "product_name": "Taro",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1427",
        "created_at": "2026-06-27T12:48:09.818Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1426",
        "created_at": "2026-06-27T12:47:52.435Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1425",
        "created_at": "2026-06-27T12:45:39.499Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "indomie goreng",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1424",
        "created_at": "2026-06-27T12:42:07.880Z",
        "items": [
          {
            "product_name": "Karen",
            "quantity": 2,
            "price": 18000
          }
        ],
        "total_amount": 36000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1423",
        "created_at": "2026-06-27T12:33:19.339Z",
        "items": [
          {
            "product_name": "Karen",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1422",
        "created_at": "2026-06-27T12:27:15.319Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1421",
        "created_at": "2026-06-27T12:27:07.140Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 25000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1420",
        "created_at": "2026-06-27T12:21:10.379Z",
        "items": [
          {
            "product_name": "Taro",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 50000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1419",
        "created_at": "2026-06-27T12:17:08.756Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1418",
        "created_at": "2026-06-27T12:05:08.278Z",
        "items": [
          {
            "product_name": "Mie goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          },
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 48000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1416",
        "created_at": "2026-06-27T12:02:56.109Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          },
          {
            "product_name": "Rotkar coklat",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 51000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1415",
        "created_at": "2026-06-27T11:51:28.260Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1414",
        "created_at": "2026-06-27T11:51:19.509Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 25000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1413",
        "created_at": "2026-06-27T11:43:04.616Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1412",
        "created_at": "2026-06-27T11:39:22.455Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Mie goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Nasi Goreng",
            "quantity": 2,
            "price": 18000
          },
          {
            "product_name": "Mineral",
            "quantity": 3,
            "price": 5000
          },
          {
            "product_name": "Rotkar coklat",
            "quantity": 2,
            "price": 12000
          },
          {
            "product_name": "Rotkar Cok-Ju",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 3,
            "price": 15000
          },
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 193000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1411",
        "created_at": "2026-06-27T10:38:32.035Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1410",
        "created_at": "2026-06-26T14:57:18.040Z",
        "items": [
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1409",
        "created_at": "2026-06-26T14:57:10.024Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1408",
        "created_at": "2026-06-26T14:54:06.269Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Nasi goreng special",
            "quantity": 2,
            "price": 23000
          },
          {
            "product_name": "Alpukat",
            "quantity": 2,
            "price": 15000
          },
          {
            "product_name": "Apel",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Teh",
            "quantity": 2,
            "price": 5000
          },
          {
            "product_name": "Rotkar ovaltine",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Rotkar Cok-Ju",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 166000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1407",
        "created_at": "2026-06-26T13:48:07.239Z",
        "items": [
          {
            "product_name": "Rotkar ovaltine",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1406",
        "created_at": "2026-06-26T12:23:09.896Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1405",
        "created_at": "2026-06-26T12:12:10.423Z",
        "items": [
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 38000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1404",
        "created_at": "2026-06-26T11:52:40.757Z",
        "items": [
          {
            "product_name": "Indomie kuah",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1402",
        "created_at": "2026-06-26T11:28:21.031Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1401",
        "created_at": "2026-06-26T11:03:17.098Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 2,
            "price": 20000
          },
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 58000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1400",
        "created_at": "2026-06-26T11:02:13.209Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1399",
        "created_at": "2026-06-26T09:49:46.879Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 2,
            "price": 15000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1398",
        "created_at": "2026-06-25T15:42:43.143Z",
        "items": [
          {
            "product_name": "Karen",
            "quantity": 3,
            "price": 18000
          },
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 69000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1397",
        "created_at": "2026-06-25T14:47:40.478Z",
        "items": [
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Teh",
            "quantity": 2,
            "price": 5000
          }
        ],
        "total_amount": 33000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1396",
        "created_at": "2026-06-25T14:41:11.861Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1395",
        "created_at": "2026-06-25T14:11:17.192Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1394",
        "created_at": "2026-06-25T14:10:53.140Z",
        "items": [
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1393",
        "created_at": "2026-06-25T14:10:32.344Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1392",
        "created_at": "2026-06-25T14:10:23.266Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1391",
        "created_at": "2026-06-25T13:57:30.661Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1390",
        "created_at": "2026-06-25T13:28:42.326Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1389",
        "created_at": "2026-06-25T13:07:41.072Z",
        "items": [
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1388",
        "created_at": "2026-06-25T13:04:41.802Z",
        "items": [
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1387",
        "created_at": "2026-06-25T12:59:50.132Z",
        "items": [
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 35000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1386",
        "created_at": "2026-06-25T12:56:54.049Z",
        "items": [
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 33000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1385",
        "created_at": "2026-06-25T12:51:10.078Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1384",
        "created_at": "2026-06-25T12:48:48.582Z",
        "items": [
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1383",
        "created_at": "2026-06-25T12:47:46.537Z",
        "items": [
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Rotkar Cok-Ju",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1382",
        "created_at": "2026-06-25T12:35:19.838Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          },
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 45000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1381",
        "created_at": "2026-06-25T12:21:29.067Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1380",
        "created_at": "2026-06-25T12:18:35.121Z",
        "items": [
          {
            "product_name": "Rotkar ovaltine",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 35000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1379",
        "created_at": "2026-06-25T12:16:26.915Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1378",
        "created_at": "2026-06-25T12:16:17.752Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 2,
            "price": 15000
          },
          {
            "product_name": "Matcha",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Mineral",
            "quantity": 2,
            "price": 5000
          }
        ],
        "total_amount": 75000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1377",
        "created_at": "2026-06-25T12:12:13.173Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1376",
        "created_at": "2026-06-25T12:12:01.939Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1375",
        "created_at": "2026-06-25T12:10:37.621Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 2,
            "price": 12000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Mie goreng",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 47000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1374",
        "created_at": "2026-06-25T11:55:31.886Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1373",
        "created_at": "2026-06-25T11:45:53.587Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 2,
            "price": 5000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1372",
        "created_at": "2026-06-25T11:43:14.896Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1371",
        "created_at": "2026-06-25T11:43:05.911Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1370",
        "created_at": "2026-06-24T15:37:17.914Z",
        "items": [
          {
            "product_name": "Matcha",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1369",
        "created_at": "2026-06-24T15:16:12.469Z",
        "items": [
          {
            "product_name": "Matcha",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1368",
        "created_at": "2026-06-24T14:58:56.926Z",
        "items": [
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Teh",
            "quantity": 2,
            "price": 5000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 2,
            "price": 15000
          },
          {
            "product_name": "Rotkar Cok-Ju",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 93000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1367",
        "created_at": "2026-06-24T14:53:43.026Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1366",
        "created_at": "2026-06-24T14:50:02.093Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1365",
        "created_at": "2026-06-24T14:25:05.376Z",
        "items": [
          {
            "product_name": "Naga",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1364",
        "created_at": "2026-06-24T14:12:06.103Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1363",
        "created_at": "2026-06-24T13:33:41.382Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 2,
            "price": 5000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1362",
        "created_at": "2026-06-24T13:32:17.811Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1361",
        "created_at": "2026-06-24T13:22:37.404Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1360",
        "created_at": "2026-06-24T13:20:31.899Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1359",
        "created_at": "2026-06-24T13:20:08.307Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1358",
        "created_at": "2026-06-24T13:06:37.928Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Nasi lalap",
            "quantity": 2,
            "price": 20000
          }
        ],
        "total_amount": 57000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1357",
        "created_at": "2026-06-24T12:57:08.499Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1356",
        "created_at": "2026-06-24T12:52:49.731Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1355",
        "created_at": "2026-06-24T12:51:27.901Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 27000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1354",
        "created_at": "2026-06-24T12:49:06.044Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1353",
        "created_at": "2026-06-24T12:48:56.416Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1352",
        "created_at": "2026-06-24T12:46:55.027Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 3,
            "price": 12000
          }
        ],
        "total_amount": 36000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1351",
        "created_at": "2026-06-24T12:46:16.296Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1350",
        "created_at": "2026-06-24T12:46:02.458Z",
        "items": [
          {
            "product_name": "Matcha",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1349",
        "created_at": "2026-06-24T12:40:40.293Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1348",
        "created_at": "2026-06-24T12:39:00.475Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1347",
        "created_at": "2026-06-24T12:38:28.233Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1346",
        "created_at": "2026-06-24T12:30:55.392Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 2,
            "price": 5000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1345",
        "created_at": "2026-06-24T12:28:03.811Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1344",
        "created_at": "2026-06-24T12:15:22.643Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 35000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1343",
        "created_at": "2026-06-24T12:14:26.897Z",
        "items": [
          {
            "product_name": "Rotkar coklat",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1342",
        "created_at": "2026-06-24T12:09:42.397Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1341",
        "created_at": "2026-06-24T12:09:17.774Z",
        "items": [
          {
            "product_name": "Americano Lemonade",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1340",
        "created_at": "2026-06-24T11:58:10.818Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          }
        ],
        "total_amount": 43000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1339",
        "created_at": "2026-06-24T11:45:53.612Z",
        "items": [
          {
            "product_name": "Matcha",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 35000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1338",
        "created_at": "2026-06-24T11:09:59.898Z",
        "items": [
          {
            "product_name": "Nasi Goreng",
            "quantity": 2,
            "price": 18000
          }
        ],
        "total_amount": 36000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1337",
        "created_at": "2026-06-23T15:48:32.968Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1336",
        "created_at": "2026-06-23T15:12:42.271Z",
        "items": [
          {
            "product_name": "Mie goreng special",
            "quantity": 1,
            "price": 23000
          }
        ],
        "total_amount": 23000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1335",
        "created_at": "2026-06-23T15:12:17.579Z",
        "items": [
          {
            "product_name": "Mie goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Teh",
            "quantity": 2,
            "price": 5000
          },
          {
            "product_name": "Rotkar ovaltine",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 68000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1334",
        "created_at": "2026-06-23T14:32:23.890Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1333",
        "created_at": "2026-06-23T14:17:23.845Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1332",
        "created_at": "2026-06-23T14:09:23.557Z",
        "items": [
          {
            "product_name": "Apel",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 2,
            "price": 15000
          }
        ],
        "total_amount": 60000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1331",
        "created_at": "2026-06-23T13:51:20.570Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1330",
        "created_at": "2026-06-23T13:45:06.140Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 42000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1329",
        "created_at": "2026-06-23T13:32:11.945Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1328",
        "created_at": "2026-06-23T13:14:39.978Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1327",
        "created_at": "2026-06-23T13:12:45.908Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1326",
        "created_at": "2026-06-23T13:08:15.470Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 2,
            "price": 15000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1325",
        "created_at": "2026-06-23T13:07:35.725Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1324",
        "created_at": "2026-06-23T12:58:30.661Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1323",
        "created_at": "2026-06-23T12:56:06.753Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1322",
        "created_at": "2026-06-23T12:52:23.621Z",
        "items": [
          {
            "product_name": "Rotkar coklat",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1321",
        "created_at": "2026-06-23T12:46:29.074Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1320",
        "created_at": "2026-06-23T12:42:26.544Z",
        "items": [
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 53000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1319",
        "created_at": "2026-06-23T12:27:49.519Z",
        "items": [
          {
            "product_name": "Kentang goreng",
            "quantity": 2,
            "price": 15000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1318",
        "created_at": "2026-06-23T12:18:19.698Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1316",
        "created_at": "2026-06-23T11:32:30.614Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1314",
        "created_at": "2026-06-23T11:07:53.419Z",
        "items": [
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          }
        ],
        "total_amount": 23000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1313",
        "created_at": "2026-06-23T10:08:19.806Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1312",
        "created_at": "2026-06-23T10:01:02.450Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1311",
        "created_at": "2026-06-22T16:38:15.370Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1310",
        "created_at": "2026-06-22T15:03:59.629Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1309",
        "created_at": "2026-06-22T14:38:47.654Z",
        "items": [
          {
            "product_name": "Matcha",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1308",
        "created_at": "2026-06-22T14:09:39.685Z",
        "items": [
          {
            "product_name": "Rotkar ovaltine",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Rotkar coklat",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Apel",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 62000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1307",
        "created_at": "2026-06-22T13:32:00.604Z",
        "items": [
          {
            "product_name": "Rotkar Cok-Ju",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1306",
        "created_at": "2026-06-22T12:59:53.596Z",
        "items": [
          {
            "product_name": "Rotkar coklat",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 27000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1305",
        "created_at": "2026-06-22T12:53:41.379Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1304",
        "created_at": "2026-06-22T11:42:29.345Z",
        "items": [
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Rotkar coklat",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Teh",
            "quantity": 3,
            "price": 5000
          }
        ],
        "total_amount": 50000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1303",
        "created_at": "2026-06-22T11:33:26.860Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1302",
        "created_at": "2026-06-22T11:05:42.715Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1301",
        "created_at": "2026-06-22T10:34:49.989Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          },
          {
            "product_name": "Americano Lemonade",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 39000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1300",
        "created_at": "2026-06-21T14:15:17.000Z",
        "items": [
          {
            "product_name": "Rotkar coklat",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1299",
        "created_at": "2026-06-21T13:51:10.331Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1298",
        "created_at": "2026-06-21T13:47:03.224Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1297",
        "created_at": "2026-06-21T13:02:07.461Z",
        "items": [
          {
            "product_name": "Mie goreng special",
            "quantity": 2,
            "price": 23000
          }
        ],
        "total_amount": 46000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1296",
        "created_at": "2026-06-21T12:34:33.771Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1295",
        "created_at": "2026-06-21T12:34:26.733Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1294",
        "created_at": "2026-06-21T12:32:51.110Z",
        "items": [
          {
            "product_name": "Karen",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1293",
        "created_at": "2026-06-21T12:32:36.464Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1292",
        "created_at": "2026-06-21T12:13:25.218Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 2,
            "price": 15000
          },
          {
            "product_name": "Mix Platter",
            "quantity": 2,
            "price": 20000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 97000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1291",
        "created_at": "2026-06-21T11:02:32.796Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1290",
        "created_at": "2026-06-21T10:51:38.530Z",
        "items": [
          {
            "product_name": "Americano Lemonade",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1289",
        "created_at": "2026-06-21T08:54:47.993Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1287",
        "created_at": "2026-06-20T16:03:59.743Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1286",
        "created_at": "2026-06-20T15:52:30.953Z",
        "items": [
          {
            "product_name": "Rotkar Cok-Ju",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1285",
        "created_at": "2026-06-20T15:34:19.696Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1284",
        "created_at": "2026-06-20T15:30:17.168Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1283",
        "created_at": "2026-06-20T15:29:47.398Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1282",
        "created_at": "2026-06-20T15:24:02.031Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1281",
        "created_at": "2026-06-20T15:18:42.551Z",
        "items": [
          {
            "product_name": "Chizzy",
            "quantity": 1,
            "price": 22000
          }
        ],
        "total_amount": 22000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1280",
        "created_at": "2026-06-20T14:59:18.629Z",
        "items": [
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Rotkar Cok-Ju",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Apel",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 45000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1279",
        "created_at": "2026-06-20T14:45:39.737Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1278",
        "created_at": "2026-06-20T14:45:19.631Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 22000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1277",
        "created_at": "2026-06-20T14:43:24.511Z",
        "items": [
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1276",
        "created_at": "2026-06-20T14:42:34.774Z",
        "items": [
          {
            "product_name": "Mie goreng",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1273",
        "created_at": "2026-06-20T14:39:14.372Z",
        "items": [
          {
            "product_name": "Naga",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Apel",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1271",
        "created_at": "2026-06-20T14:38:19.049Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1270",
        "created_at": "2026-06-20T14:37:37.369Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1269",
        "created_at": "2026-06-20T14:17:51.768Z",
        "items": [
          {
            "product_name": "Naga",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1268",
        "created_at": "2026-06-20T14:15:03.819Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1267",
        "created_at": "2026-06-20T14:07:13.431Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Rotkar Cok-Ju",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 32000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1266",
        "created_at": "2026-06-20T14:06:21.071Z",
        "items": [
          {
            "product_name": "Mie goreng special",
            "quantity": 2,
            "price": 23000
          },
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Naga",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mineral",
            "quantity": 2,
            "price": 5000
          },
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 106000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1265",
        "created_at": "2026-06-20T13:40:48.415Z",
        "items": [
          {
            "product_name": "Rotkar keju",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1264",
        "created_at": "2026-06-20T13:40:31.869Z",
        "items": [
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 40000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1263",
        "created_at": "2026-06-20T13:38:29.351Z",
        "items": [
          {
            "product_name": "Americano Lemonade",
            "quantity": 2,
            "price": 15000
          },
          {
            "product_name": "Rotkar Cok-Ju",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 50000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1262",
        "created_at": "2026-06-20T13:26:47.260Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1261",
        "created_at": "2026-06-20T13:14:56.015Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1260",
        "created_at": "2026-06-20T13:07:12.009Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Americano Lemonade",
            "quantity": 2,
            "price": 15000
          }
        ],
        "total_amount": 45000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1259",
        "created_at": "2026-06-20T13:04:05.987Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1258",
        "created_at": "2026-06-20T13:03:06.161Z",
        "items": [
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1257",
        "created_at": "2026-06-20T13:01:54.632Z",
        "items": [
          {
            "product_name": "Nasi Goreng",
            "quantity": 2,
            "price": 18000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 53000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1256",
        "created_at": "2026-06-20T12:57:12.067Z",
        "items": [
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Rotkar Cok-Ju",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 50000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1255",
        "created_at": "2026-06-20T12:54:40.443Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1254",
        "created_at": "2026-06-20T12:54:14.347Z",
        "items": [
          {
            "product_name": "Mix Platter",
            "quantity": 2,
            "price": 20000
          }
        ],
        "total_amount": 40000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1253",
        "created_at": "2026-06-20T12:51:17.897Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 25000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1252",
        "created_at": "2026-06-20T12:41:31.593Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1251",
        "created_at": "2026-06-20T12:40:57.930Z",
        "items": [
          {
            "product_name": "Karen",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "indomie goreng",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Matcha",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 75000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1250",
        "created_at": "2026-06-20T12:37:34.179Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1249",
        "created_at": "2026-06-20T12:37:23.748Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1248",
        "created_at": "2026-06-20T12:36:38.407Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1247",
        "created_at": "2026-06-20T12:34:03.944Z",
        "items": [
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1246",
        "created_at": "2026-06-20T12:13:59.534Z",
        "items": [
          {
            "product_name": "Matcha",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1245",
        "created_at": "2026-06-20T12:09:54.496Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1244",
        "created_at": "2026-06-20T12:04:38.420Z",
        "items": [
          {
            "product_name": "Mie goreng",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1243",
        "created_at": "2026-06-20T12:03:51.158Z",
        "items": [
          {
            "product_name": "Mix Platter",
            "quantity": 2,
            "price": 20000
          },
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 75000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1242",
        "created_at": "2026-06-20T11:56:51.719Z",
        "items": [
          {
            "product_name": "Naga",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1241",
        "created_at": "2026-06-20T11:45:44.579Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1240",
        "created_at": "2026-06-20T11:44:48.624Z",
        "items": [
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          }
        ],
        "total_amount": 23000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1239",
        "created_at": "2026-06-20T11:44:42.317Z",
        "items": [
          {
            "product_name": "Kentang goreng",
            "quantity": 2,
            "price": 15000
          },
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Mie goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "krupuk",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Mineral",
            "quantity": 3,
            "price": 5000
          },
          {
            "product_name": "Rotkar coklat keju",
            "quantity": 2,
            "price": 15000
          }
        ],
        "total_amount": 161000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1238",
        "created_at": "2026-06-20T10:55:27.990Z",
        "items": [
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1237",
        "created_at": "2026-06-20T09:37:17.215Z",
        "items": [
          {
            "product_name": "Americano Lemonade",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1236",
        "created_at": "2026-06-19T14:56:47.215Z",
        "items": [
          {
            "product_name": "Mie goreng",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Rotkar coklat",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1235",
        "created_at": "2026-06-19T14:39:18.848Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1234",
        "created_at": "2026-06-19T14:39:11.725Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 2,
            "price": 10000
          },
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Rotkar coklat",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 62000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1233",
        "created_at": "2026-06-19T14:10:40.511Z",
        "items": [
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 2,
            "price": 5000
          },
          {
            "product_name": "Teh",
            "quantity": 4,
            "price": 5000
          },
          {
            "product_name": "Mie goreng special",
            "quantity": 1,
            "price": 23000
          }
        ],
        "total_amount": 96000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1232",
        "created_at": "2026-06-19T13:52:38.662Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1231",
        "created_at": "2026-06-19T13:33:57.276Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1230",
        "created_at": "2026-06-19T13:33:33.274Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1229",
        "created_at": "2026-06-19T13:19:35.687Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1228",
        "created_at": "2026-06-19T13:10:32.946Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1227",
        "created_at": "2026-06-19T12:58:01.919Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1226",
        "created_at": "2026-06-19T12:54:53.773Z",
        "items": [
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Mie goreng",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 38000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1225",
        "created_at": "2026-06-19T12:53:41.268Z",
        "items": [
          {
            "product_name": "Belly",
            "quantity": 2,
            "price": 15000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1224",
        "created_at": "2026-06-19T12:52:45.497Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1223",
        "created_at": "2026-06-19T12:51:31.167Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1222",
        "created_at": "2026-06-19T12:38:52.887Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 47000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1221",
        "created_at": "2026-06-19T12:28:32.691Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1220",
        "created_at": "2026-06-19T11:46:13.299Z",
        "items": [
          {
            "product_name": "Mie goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 43000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1219",
        "created_at": "2026-06-18T15:42:08.272Z",
        "items": [
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1218",
        "created_at": "2026-06-18T15:36:29.227Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1217",
        "created_at": "2026-06-18T15:32:20.735Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1216",
        "created_at": "2026-06-18T15:03:47.725Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1215",
        "created_at": "2026-06-18T13:54:32.664Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1214",
        "created_at": "2026-06-18T13:40:35.181Z",
        "items": [
          {
            "product_name": "Apel",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1213",
        "created_at": "2026-06-18T13:40:09.954Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 17000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1212",
        "created_at": "2026-06-18T13:39:41.870Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1211",
        "created_at": "2026-06-18T13:08:37.556Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1210",
        "created_at": "2026-06-18T12:50:43.247Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1209",
        "created_at": "2026-06-18T12:46:55.042Z",
        "items": [
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 42000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1208",
        "created_at": "2026-06-18T11:59:56.158Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          }
        ],
        "total_amount": 43000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1207",
        "created_at": "2026-06-18T11:36:45.507Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          },
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 70000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1206",
        "created_at": "2026-06-18T11:23:47.179Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1205",
        "created_at": "2026-06-18T11:23:41.200Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Rotkar keju",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 47000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1204",
        "created_at": "2026-06-18T10:53:48.758Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 22000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1203",
        "created_at": "2026-06-18T10:21:17.393Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1202",
        "created_at": "2026-06-18T09:45:25.735Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1201",
        "created_at": "2026-06-17T13:26:58.153Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1200",
        "created_at": "2026-06-17T13:22:39.091Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1199",
        "created_at": "2026-06-17T13:01:25.208Z",
        "items": [
          {
            "product_name": "Rotkar coklat",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Naga",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Apel",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 57000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1198",
        "created_at": "2026-06-17T12:40:03.985Z",
        "items": [
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1197",
        "created_at": "2026-06-17T12:25:37.530Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1196",
        "created_at": "2026-06-17T12:04:31.602Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Mie goreng",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 48000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1195",
        "created_at": "2026-06-17T12:02:56.859Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1194",
        "created_at": "2026-06-17T11:30:55.545Z",
        "items": [
          {
            "product_name": "Mie goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 73000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1193",
        "created_at": "2026-06-17T11:12:55.345Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 47000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1192",
        "created_at": "2026-06-16T15:50:16.849Z",
        "items": [
          {
            "product_name": "Ayam Goreng",
            "quantity": 9,
            "price": 10000
          }
        ],
        "total_amount": 90000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1191",
        "created_at": "2026-06-16T14:37:49.188Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1190",
        "created_at": "2026-06-16T14:35:02.843Z",
        "items": [
          {
            "product_name": "Rotkar coklat",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1189",
        "created_at": "2026-06-16T13:41:56.287Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1188",
        "created_at": "2026-06-16T13:40:25.915Z",
        "items": [
          {
            "product_name": "Karen",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Vanny",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 36000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1187",
        "created_at": "2026-06-16T13:34:54.762Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1186",
        "created_at": "2026-06-16T13:33:55.219Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1185",
        "created_at": "2026-06-16T13:22:52.759Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1184",
        "created_at": "2026-06-16T13:22:36.145Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1183",
        "created_at": "2026-06-16T13:14:28.838Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1182",
        "created_at": "2026-06-16T13:08:39.096Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1181",
        "created_at": "2026-06-16T13:07:55.578Z",
        "items": [
          {
            "product_name": "krupuk",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1180",
        "created_at": "2026-06-16T13:04:00.187Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1179",
        "created_at": "2026-06-16T11:57:00.710Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1178",
        "created_at": "2026-06-16T11:52:26.427Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 25000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1177",
        "created_at": "2026-06-16T11:51:41.123Z",
        "items": [
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Teh",
            "quantity": 2,
            "price": 5000
          }
        ],
        "total_amount": 33000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1176",
        "created_at": "2026-06-16T11:19:29.358Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 2,
            "price": 5000
          },
          {
            "product_name": "indomie goreng",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 22000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1175",
        "created_at": "2026-06-16T10:33:50.623Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1174",
        "created_at": "2026-06-16T10:06:12.877Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1173",
        "created_at": "2026-06-16T04:57:11.800Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1172",
        "created_at": "2026-06-15T14:55:16.127Z",
        "items": [
          {
            "product_name": "Chizzy",
            "quantity": 1,
            "price": 22000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 37000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1171",
        "created_at": "2026-06-15T14:39:25.089Z",
        "items": [
          {
            "product_name": "Nasi goreng special",
            "quantity": 2,
            "price": 23000
          }
        ],
        "total_amount": 46000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1170",
        "created_at": "2026-06-15T14:20:00.033Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1169",
        "created_at": "2026-06-15T13:43:57.508Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1168",
        "created_at": "2026-06-15T13:41:43.032Z",
        "items": [
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1167",
        "created_at": "2026-06-15T13:40:31.414Z",
        "items": [
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1166",
        "created_at": "2026-06-15T13:18:02.732Z",
        "items": [
          {
            "product_name": "Matcha",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1165",
        "created_at": "2026-06-15T13:00:59.488Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1164",
        "created_at": "2026-06-15T13:00:43.047Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1163",
        "created_at": "2026-06-15T12:58:25.423Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1162",
        "created_at": "2026-06-15T12:58:13.360Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 17000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1161",
        "created_at": "2026-06-15T12:54:48.725Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1160",
        "created_at": "2026-06-15T12:45:34.865Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1159",
        "created_at": "2026-06-15T12:42:21.825Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1158",
        "created_at": "2026-06-15T12:42:18.670Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1157",
        "created_at": "2026-06-15T12:39:16.488Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1156",
        "created_at": "2026-06-15T12:37:47.780Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 39000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1155",
        "created_at": "2026-06-15T12:34:30.792Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1154",
        "created_at": "2026-06-15T12:33:55.457Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1153",
        "created_at": "2026-06-15T12:11:16.386Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1152",
        "created_at": "2026-06-15T12:04:39.806Z",
        "items": [
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1151",
        "created_at": "2026-06-15T12:04:34.645Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Chizzy",
            "quantity": 1,
            "price": 22000
          },
          {
            "product_name": "Nasi goreng special",
            "quantity": 2,
            "price": 23000
          }
        ],
        "total_amount": 83000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1150",
        "created_at": "2026-06-15T11:46:49.074Z",
        "items": [
          {
            "product_name": "krupuk",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1149",
        "created_at": "2026-06-15T11:46:14.537Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1148",
        "created_at": "2026-06-15T11:45:28.031Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1147",
        "created_at": "2026-06-15T11:40:48.657Z",
        "items": [
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 32000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1146",
        "created_at": "2026-06-15T11:32:05.186Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1145",
        "created_at": "2026-06-15T11:30:29.739Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1144",
        "created_at": "2026-06-15T11:09:22.515Z",
        "items": [
          {
            "product_name": "Mie goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Teh",
            "quantity": 2,
            "price": 5000
          }
        ],
        "total_amount": 56000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1143",
        "created_at": "2026-06-15T10:17:55.612Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1142",
        "created_at": "2026-06-15T09:57:09.820Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 27000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1141",
        "created_at": "2026-06-15T09:40:32.244Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1140",
        "created_at": "2026-06-14T14:51:34.945Z",
        "items": [
          {
            "product_name": "krupuk",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1139",
        "created_at": "2026-06-14T14:44:50.936Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1138",
        "created_at": "2026-06-14T14:30:40.284Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1137",
        "created_at": "2026-06-14T14:30:34.933Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1136",
        "created_at": "2026-06-14T14:28:22.078Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1135",
        "created_at": "2026-06-14T14:28:04.832Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1134",
        "created_at": "2026-06-14T14:24:16.055Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1133",
        "created_at": "2026-06-14T14:21:41.647Z",
        "items": [
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 23000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1132",
        "created_at": "2026-06-14T14:12:55.321Z",
        "items": [
          {
            "product_name": "Rotkar Cok-Ju",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1131",
        "created_at": "2026-06-14T13:37:03.896Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1130",
        "created_at": "2026-06-14T13:08:46.192Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1129",
        "created_at": "2026-06-14T12:53:21.552Z",
        "items": [
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Apel",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 40000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1128",
        "created_at": "2026-06-14T12:33:14.549Z",
        "items": [
          {
            "product_name": "Karen",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1127",
        "created_at": "2026-06-14T12:25:31.836Z",
        "items": [
          {
            "product_name": "Rotkar Cok-Ju",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1126",
        "created_at": "2026-06-14T12:21:31.836Z",
        "items": [
          {
            "product_name": "Karen",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1125",
        "created_at": "2026-06-14T12:12:02.422Z",
        "items": [
          {
            "product_name": "indomie goreng",
            "quantity": 2,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1124",
        "created_at": "2026-06-14T12:05:49.196Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1123",
        "created_at": "2026-06-14T11:50:20.789Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1122",
        "created_at": "2026-06-14T11:50:08.477Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 47000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1121",
        "created_at": "2026-06-14T11:44:03.864Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 17000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1120",
        "created_at": "2026-06-14T11:37:41.625Z",
        "items": [
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 53000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1119",
        "created_at": "2026-06-14T11:32:11.918Z",
        "items": [
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 33000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1118",
        "created_at": "2026-06-14T11:27:05.932Z",
        "items": [
          {
            "product_name": "Matcha",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          }
        ],
        "total_amount": 43000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1117",
        "created_at": "2026-06-14T11:12:06.451Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1116",
        "created_at": "2026-06-14T11:11:27.886Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1115",
        "created_at": "2026-06-14T10:00:05.690Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1114",
        "created_at": "2026-06-14T09:38:57.700Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1113",
        "created_at": "2026-06-14T09:32:35.841Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 3,
            "price": 12000
          }
        ],
        "total_amount": 36000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1112",
        "created_at": "2026-06-14T09:20:37.456Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1111",
        "created_at": "2026-06-14T09:20:00.257Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 2,
            "price": 5000
          }
        ],
        "total_amount": 10000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1110",
        "created_at": "2026-06-14T08:04:28.285Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1109",
        "created_at": "2026-06-14T07:46:17.991Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1108",
        "created_at": "2026-06-13T15:47:27.143Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1106",
        "created_at": "2026-06-13T15:21:46.818Z",
        "items": [
          {
            "product_name": "Matcha",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1105",
        "created_at": "2026-06-13T14:43:17.855Z",
        "items": [
          {
            "product_name": "Taro",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1104",
        "created_at": "2026-06-13T14:42:11.989Z",
        "items": [
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Teh",
            "quantity": 2,
            "price": 5000
          }
        ],
        "total_amount": 33000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1103",
        "created_at": "2026-06-13T14:32:35.105Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1102",
        "created_at": "2026-06-13T14:31:35.668Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1101",
        "created_at": "2026-06-13T14:31:23.159Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "indomie goreng",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 17000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1100",
        "created_at": "2026-06-13T14:26:52.156Z",
        "items": [
          {
            "product_name": "indomie goreng",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1099",
        "created_at": "2026-06-13T14:12:03.427Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1098",
        "created_at": "2026-06-13T13:38:37.278Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Chizzy",
            "quantity": 1,
            "price": 22000
          },
          {
            "product_name": "Rotkar coklat",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 49000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1097",
        "created_at": "2026-06-13T13:25:11.846Z",
        "items": [
          {
            "product_name": "krupuk",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1096",
        "created_at": "2026-06-13T13:25:06.837Z",
        "items": [
          {
            "product_name": "Rotkar coklat",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Rotkar keju",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1095",
        "created_at": "2026-06-13T13:17:25.362Z",
        "items": [
          {
            "product_name": "Rotkar coklat",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1094",
        "created_at": "2026-06-13T13:01:11.148Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Matcha",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Rotkar Cok-Ju",
            "quantity": 2,
            "price": 15000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 2,
            "price": 15000
          }
        ],
        "total_amount": 115000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1093",
        "created_at": "2026-06-13T12:47:58.638Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 27000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1092",
        "created_at": "2026-06-13T12:42:33.793Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Rotkar coklat",
            "quantity": 4,
            "price": 12000
          },
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 4,
            "price": 5000
          },
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 93000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1091",
        "created_at": "2026-06-13T12:39:58.501Z",
        "items": [
          {
            "product_name": "Rotkar Cok-Ju",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1090",
        "created_at": "2026-06-13T12:20:47.806Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1088",
        "created_at": "2026-06-13T12:20:30.515Z",
        "items": [
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 25000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1087",
        "created_at": "2026-06-13T11:50:18.376Z",
        "items": [
          {
            "product_name": "Kentang goreng",
            "quantity": 3,
            "price": 15000
          }
        ],
        "total_amount": 45000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1086",
        "created_at": "2026-06-13T11:48:57.988Z",
        "items": [
          {
            "product_name": "Rotkar Cok-Ju",
            "quantity": 3,
            "price": 15000
          },
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mie goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Nasi goreng special",
            "quantity": 2,
            "price": 23000
          },
          {
            "product_name": "Mie goreng",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Mineral",
            "quantity": 4,
            "price": 5000
          },
          {
            "product_name": "Nasi",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 187000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1085",
        "created_at": "2026-06-12T15:12:40.406Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1084",
        "created_at": "2026-06-12T15:08:44.641Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1083",
        "created_at": "2026-06-12T14:05:23.227Z",
        "items": [
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1082",
        "created_at": "2026-06-12T13:54:21.646Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1081",
        "created_at": "2026-06-12T13:42:50.579Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1080",
        "created_at": "2026-06-12T13:28:18.883Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Karen",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1079",
        "created_at": "2026-06-12T12:56:52.076Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 27000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1078",
        "created_at": "2026-06-12T12:29:45.051Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1077",
        "created_at": "2026-06-12T11:31:24.026Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 27000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1076",
        "created_at": "2026-06-12T11:31:02.722Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1075",
        "created_at": "2026-06-11T15:40:55.889Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1074",
        "created_at": "2026-06-11T15:40:37.051Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1073",
        "created_at": "2026-06-11T15:26:44.733Z",
        "items": [
          {
            "product_name": "Nasi",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1072",
        "created_at": "2026-06-11T15:26:13.606Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          },
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 2,
            "price": 5000
          },
          {
            "product_name": "Teh",
            "quantity": 2,
            "price": 5000
          },
          {
            "product_name": "indomie goreng",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Mix Platter",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Naga",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 140000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1071",
        "created_at": "2026-06-11T15:24:52.371Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 4,
            "price": 12000
          },
          {
            "product_name": "Belly",
            "quantity": 2,
            "price": 15000
          },
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Chizzy",
            "quantity": 2,
            "price": 22000
          },
          {
            "product_name": "Choco",
            "quantity": 4,
            "price": 15000
          },
          {
            "product_name": "Americano",
            "quantity": 2,
            "price": 12000
          }
        ],
        "total_amount": 221000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1070",
        "created_at": "2026-06-11T10:20:39.229Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1069",
        "created_at": "2026-06-10T13:54:08.624Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1068",
        "created_at": "2026-06-10T13:45:42.940Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1067",
        "created_at": "2026-06-10T13:45:23.500Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 17000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1066",
        "created_at": "2026-06-10T13:35:05.376Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1065",
        "created_at": "2026-06-10T13:35:00.024Z",
        "items": [
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Rotkar keju",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 27000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1064",
        "created_at": "2026-06-10T13:06:30.617Z",
        "items": [
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Mie goreng special",
            "quantity": 1,
            "price": 23000
          }
        ],
        "total_amount": 46000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1063",
        "created_at": "2026-06-10T12:23:41.173Z",
        "items": [
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1062",
        "created_at": "2026-06-10T12:21:47.056Z",
        "items": [
          {
            "product_name": "Teh",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Chizzy",
            "quantity": 1,
            "price": 22000
          }
        ],
        "total_amount": 27000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1061",
        "created_at": "2026-06-10T11:36:32.747Z",
        "items": [
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1060",
        "created_at": "2026-06-10T11:36:02.712Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 2,
            "price": 5000
          },
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 28000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1059",
        "created_at": "2026-06-10T11:30:41.233Z",
        "items": [
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Mie goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Naga",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Rotkar Cok-Ju",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 116000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1058",
        "created_at": "2026-06-10T10:11:12.259Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 27000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1057",
        "created_at": "2026-06-09T16:11:39.542Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 5,
            "price": 15000
          },
          {
            "product_name": "Matcha",
            "quantity": 1,
            "price": 22000
          }
        ],
        "total_amount": 97000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1056",
        "created_at": "2026-06-09T16:02:14.196Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 4,
            "price": 15000
          },
          {
            "product_name": "Naga",
            "quantity": 3,
            "price": 15000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 4,
            "price": 10000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 2,
            "price": 15000
          },
          {
            "product_name": "Mie goreng special",
            "quantity": 2,
            "price": 23000
          },
          {
            "product_name": "Rotkar keju",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Apel",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Rotkar ovaltine",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Rotkar coklat",
            "quantity": 2,
            "price": 12000
          },
          {
            "product_name": "Nasi lalap",
            "quantity": 2,
            "price": 20000
          },
          {
            "product_name": "Nasi goreng special",
            "quantity": 2,
            "price": 23000
          }
        ],
        "total_amount": 373000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1055",
        "created_at": "2026-06-09T12:53:09.706Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1054",
        "created_at": "2026-06-09T12:51:46.672Z",
        "items": [
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1053",
        "created_at": "2026-06-09T12:51:26.939Z",
        "items": [
          {
            "product_name": "Mie goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Choco",
            "quantity": 2,
            "price": 15000
          }
        ],
        "total_amount": 53000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1052",
        "created_at": "2026-06-09T12:49:08.030Z",
        "items": [
          {
            "product_name": "Alpukat",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Teh Tarik",
            "quantity": 1,
            "price": 10000
          },
          {
            "product_name": "Apel",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Rotkar keju",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 67000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1049",
        "created_at": "2026-06-09T12:13:19.377Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Nasi lalap",
            "quantity": 2,
            "price": 20000
          },
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          }
        ],
        "total_amount": 85000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1048",
        "created_at": "2026-06-09T12:11:57.265Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1047",
        "created_at": "2026-06-09T12:09:41.126Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1046",
        "created_at": "2026-06-09T12:03:32.957Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Es Jeruk Peras",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 17000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1044",
        "created_at": "2026-06-09T12:01:50.707Z",
        "items": [
          {
            "product_name": "Mie goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          }
        ],
        "total_amount": 46000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1042",
        "created_at": "2026-06-09T11:47:48.475Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 2,
            "price": 12000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Nasi lalap",
            "quantity": 1,
            "price": 20000
          },
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 71000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1040",
        "created_at": "2026-06-09T11:44:56.901Z",
        "items": [
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 23000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1039",
        "created_at": "2026-06-09T11:15:18.587Z",
        "items": [
          {
            "product_name": "Karen",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1038",
        "created_at": "2026-06-08T15:57:30.824Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 2,
            "price": 15000
          },
          {
            "product_name": "Matcha",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 50000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1037",
        "created_at": "2026-06-08T15:54:27.868Z",
        "items": [
          {
            "product_name": "Matcha",
            "quantity": 1,
            "price": 20000
          }
        ],
        "total_amount": 20000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1036",
        "created_at": "2026-06-08T13:48:34.794Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Mie goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 58000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1035",
        "created_at": "2026-06-08T13:10:51.199Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          },
          {
            "product_name": "Rotkar coklat keju",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 54000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1034",
        "created_at": "2026-06-08T13:01:12.082Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Choco",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 27000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1033",
        "created_at": "2026-06-08T12:47:37.026Z",
        "items": [
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1032",
        "created_at": "2026-06-08T12:47:19.256Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 2,
            "price": 12000
          }
        ],
        "total_amount": 24000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1031",
        "created_at": "2026-06-08T12:41:52.070Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          }
        ],
        "total_amount": 5000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1030",
        "created_at": "2026-06-08T12:31:31.157Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 2,
            "price": 15000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 45000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1029",
        "created_at": "2026-06-08T11:48:59.143Z",
        "items": [
          {
            "product_name": "Kentang goreng",
            "quantity": 5,
            "price": 15000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 87000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1028",
        "created_at": "2026-06-08T11:39:55.696Z",
        "items": [
          {
            "product_name": "Mineral",
            "quantity": 1,
            "price": 5000
          },
          {
            "product_name": "Naga",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Nasi goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Mie goreng special",
            "quantity": 1,
            "price": 23000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 93000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1026",
        "created_at": "2026-06-08T11:07:04.846Z",
        "items": [
          {
            "product_name": "Nasi Goreng",
            "quantity": 1,
            "price": 18000
          },
          {
            "product_name": "Kentang goreng",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 33000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1025",
        "created_at": "2026-06-08T11:00:50.399Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1024",
        "created_at": "2026-06-08T09:59:17.598Z",
        "items": [
          {
            "product_name": "PISANG GORENG",
            "quantity": 8,
            "price": 2000
          }
        ],
        "total_amount": 16000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1023",
        "created_at": "2026-06-08T06:13:48.554Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1022",
        "created_at": "2026-06-08T06:13:39.891Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 27000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1021",
        "created_at": "2026-06-08T04:17:58.741Z",
        "items": [
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1020",
        "created_at": "2026-06-08T04:10:07.913Z",
        "items": [
          {
            "product_name": "Chizzy",
            "quantity": 1,
            "price": 22000
          }
        ],
        "total_amount": 22000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1019",
        "created_at": "2026-06-08T04:09:39.107Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1018",
        "created_at": "2026-06-07T15:29:59.477Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1017",
        "created_at": "2026-06-07T15:29:31.401Z",
        "items": [
          {
            "product_name": "Karen",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 18000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1016",
        "created_at": "2026-06-07T15:29:19.482Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Karen",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1015",
        "created_at": "2026-06-07T15:29:10.560Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1014",
        "created_at": "2026-06-07T15:29:04.126Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1013",
        "created_at": "2026-06-07T15:28:54.966Z",
        "items": [
          {
            "product_name": "Milky Nefo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1012",
        "created_at": "2026-06-07T15:28:46.850Z",
        "items": [
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1010",
        "created_at": "2026-06-07T15:28:33.457Z",
        "items": [
          {
            "product_name": "Americano",
            "quantity": 1,
            "price": 12000
          },
          {
            "product_name": "Karen",
            "quantity": 1,
            "price": 18000
          }
        ],
        "total_amount": 30000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1007",
        "created_at": "2026-06-07T15:27:51.803Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1006",
        "created_at": "2026-06-07T15:27:48.673Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1005",
        "created_at": "2026-06-07T15:27:34.869Z",
        "items": [
          {
            "product_name": "Belly",
            "quantity": 1,
            "price": 15000
          }
        ],
        "total_amount": 15000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1004",
        "created_at": "2026-06-07T15:27:28.690Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "Cash"
      },
      {
        "id": "TRX-1003",
        "created_at": "2026-06-07T15:27:20.241Z",
        "items": [
          {
            "product_name": "Milo",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 27000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1002",
        "created_at": "2026-06-07T15:27:04.651Z",
        "items": [
          {
            "product_name": "Nefo",
            "quantity": 1,
            "price": 12000
          }
        ],
        "total_amount": 12000,
        "status": "paid",
        "payment_method": "QRIS"
      },
      {
        "id": "TRX-1001",
        "created_at": "2026-06-07T15:26:52.003Z",
        "items": [
          {
            "product_name": "Mocca",
            "quantity": 1,
            "price": 15000
          },
          {
            "product_name": "Milk",
            "quantity": 1,
            "price": 10000
          }
        ],
        "total_amount": 25000,
        "status": "paid",
        "payment_method": "QRIS"
      }
    ],
    "expenses": [
      {
        "id": "9e8ca214-668d-464f-9b58-70b91c58b65b",
        "date": "2026-08-25",
        "name": "creamer",
        "category": "kopi",
        "amount": 34000
      },
      {
        "id": "1181c547-bbfd-4c8d-8b6b-6f99deb0e3d2",
        "date": "2026-08-23",
        "name": "supplies",
        "category": "dapur",
        "amount": 102000
      },
      {
        "id": "8604c554-771f-45dc-bbd4-55e0e898c19f",
        "date": "2026-08-23",
        "name": "SKM",
        "category": "kopi",
        "amount": 64000
      },
      {
        "id": "94e0c48f-bd3c-4bd5-bd3a-f2418dbce3b1",
        "date": "2026-08-22",
        "name": "supplies",
        "category": "dapur",
        "amount": 208000
      },
      {
        "id": "2344eb84-4694-4894-9d76-32bafbe036f9",
        "date": "2026-08-22",
        "name": "bikop",
        "category": "kopi",
        "amount": 75000
      },
      {
        "id": "10ccdf5d-a7ea-4301-af11-2ff9e937a6dd",
        "date": "2026-08-22",
        "name": "uht",
        "category": "kopi",
        "amount": 23000
      },
      {
        "id": "27d06de0-c40f-490f-a36e-43bb6457714d",
        "date": "2026-08-21",
        "name": "es batu",
        "category": "kopi",
        "amount": 17000
      },
      {
        "id": "0c97fbce-0ca1-4d7d-8475-f7bc3115c86c",
        "date": "2026-08-21",
        "name": "SKM",
        "category": "kopi",
        "amount": 68000
      },
      {
        "id": "bcdc7553-51d6-4c35-93fc-3024b08064cb",
        "date": "2026-08-21",
        "name": "uht",
        "category": "kopi",
        "amount": 23000
      },
      {
        "id": "90f41e2b-6a39-4c62-b631-00b68d9843a0",
        "date": "2026-08-21",
        "name": "Supplies",
        "category": "Dapur",
        "amount": 325000
      },
      {
        "id": "cbd6cd5b-a419-4c01-a380-8d633effb8d4",
        "date": "2026-08-20",
        "name": "es batu",
        "category": "kopi",
        "amount": 17000
      },
      {
        "id": "3772af8f-ff3b-4b66-bca8-db5c443b1609",
        "date": "2026-08-20",
        "name": "uht",
        "category": "kopi",
        "amount": 23000
      },
      {
        "id": "7a7a6bc5-7b37-48cb-943a-0f713cbe8730",
        "date": "2026-08-20",
        "name": "bikop",
        "category": "kopi",
        "amount": 75000
      },
      {
        "id": "1421082c-7ec1-458e-a628-ddcaa60f8199",
        "date": "2026-08-20",
        "name": "Gula",
        "category": "dapur",
        "amount": 20000
      },
      {
        "id": "379aac7b-ae3d-4bca-8bce-3c74fd37057e",
        "date": "2026-08-20",
        "name": "supplies",
        "category": "dapur",
        "amount": 233000
      },
      {
        "id": "1de5df01-234b-4693-9a19-a9d714f87bb0",
        "date": "2026-08-20",
        "name": "UHT",
        "category": "kopi",
        "amount": 23000
      },
      {
        "id": "e03e5bdb-6d7b-431d-bf88-f9069a809fc5",
        "date": "2026-08-19",
        "name": "WIFI",
        "category": "KOPI",
        "amount": 590000
      },
      {
        "id": "1854b501-d851-4c6f-a7e6-8f802e66a111",
        "date": "2026-08-19",
        "name": "LISTRIK",
        "category": "KOPI",
        "amount": 726000
      },
      {
        "id": "1fc20086-4440-49b5-ba41-72282e3b5cef",
        "date": "2026-08-19",
        "name": "es batu",
        "category": "kopi",
        "amount": 17000
      },
      {
        "id": "0065a5c3-73b2-48d3-81a0-525043d7b60c",
        "date": "2026-08-19",
        "name": "gelas 16",
        "category": "kopi",
        "amount": 28000
      },
      {
        "id": "bc46e3a5-87e4-4a3a-990f-6afcf151a57f",
        "date": "2026-08-19",
        "name": "sedotan",
        "category": "kopi",
        "amount": 25000
      },
      {
        "id": "d4a5a1e7-c356-4aeb-9043-c38e9500ef2b",
        "date": "2026-08-19",
        "name": "skm",
        "category": "kopi",
        "amount": 68000
      },
      {
        "id": "2e5203f4-4a95-453c-9e54-fb9b8b9982e5",
        "date": "2026-08-19",
        "name": "milo",
        "category": "kopi",
        "amount": 50000
      },
      {
        "id": "941449e9-d0b2-4c50-a024-f5d048dc7940",
        "date": "2026-08-19",
        "name": "uht",
        "category": "kopi",
        "amount": 23000
      },
      {
        "id": "4b3ccbda-8d0e-4498-ae21-2c9154e6fae5",
        "date": "2026-08-18",
        "name": "Cup Sealer",
        "category": "Kopi",
        "amount": 52000
      },
      {
        "id": "bc2e9962-cdf5-4803-9612-e935f754cc3d",
        "date": "2026-08-18",
        "name": "es batu",
        "category": "kopi",
        "amount": 17000
      },
      {
        "id": "60917554-7070-4f39-b677-ea7ac0e8a0bc",
        "date": "2026-08-18",
        "name": "Supplies",
        "category": "Dapur",
        "amount": 413000
      },
      {
        "id": "a8ea18fa-ce6b-4681-88b3-1301cc2d23de",
        "date": "2026-08-18",
        "name": "Galon",
        "category": "Kopi",
        "amount": 24000
      },
      {
        "id": "7a59c4b6-c3f2-43b8-bcf5-26252a106d77",
        "date": "2026-08-17",
        "name": "Matcha",
        "category": "Kopi",
        "amount": 185000
      },
      {
        "id": "c0037fe8-b17e-4cd1-bf33-d8119775c3d2",
        "date": "2026-08-17",
        "name": "UHT",
        "category": "Kopi",
        "amount": 23000
      },
      {
        "id": "dfd648e8-52e8-4b4a-b1ef-e99c323f4a72",
        "date": "2026-08-17",
        "name": "Creamer",
        "category": "Kopi",
        "amount": 34000
      },
      {
        "id": "a9806bc4-4eb7-4754-8a51-ffa8d6eae009",
        "date": "2026-08-17",
        "name": "SKM",
        "category": "Kopi",
        "amount": 68000
      },
      {
        "id": "913b605e-66a6-4c1d-9af0-f81544700835",
        "date": "2026-08-17",
        "name": "Bikop",
        "category": "Kopi",
        "amount": 75000
      },
      {
        "id": "9960f0eb-b162-458f-a88f-6082f101b9c3",
        "date": "2026-08-17",
        "name": "Supplies",
        "category": "Dapur",
        "amount": 115000
      },
      {
        "id": "687b8726-2440-452e-aca8-0901095c247b",
        "date": "2026-08-16",
        "name": "Es Batu",
        "category": "Kopi",
        "amount": 17000
      },
      {
        "id": "899f57e1-7846-425f-becb-2c91ed9ad22f",
        "date": "2026-08-16",
        "name": "UHT",
        "category": "Kopi",
        "amount": 23000
      },
      {
        "id": "2d88f80e-9e99-44fa-8596-401ae901cfe7",
        "date": "2026-08-16",
        "name": "Supplies",
        "category": "Dapur",
        "amount": 350000
      },
      {
        "id": "f5011494-09c1-4221-9c1c-aef66e06678c",
        "date": "2026-08-15",
        "name": "Tissue",
        "category": "Kopi",
        "amount": 68000
      },
      {
        "id": "7f3d57bc-a1dc-4f63-b5fd-70d978cd8a90",
        "date": "2026-08-15",
        "name": "es batu",
        "category": "kopi",
        "amount": 17000
      },
      {
        "id": "b091d025-49d8-4d95-8945-de1e0200a818",
        "date": "2026-08-15",
        "name": "Gelas 14",
        "category": "kopi",
        "amount": 28000
      },
      {
        "id": "87967dcf-ab2a-495a-8f27-1de4a584c272",
        "date": "2026-08-15",
        "name": "Bikop",
        "category": "kopi",
        "amount": 75000
      },
      {
        "id": "5f6fc916-b1f0-4e1a-8546-e502fd48a8d6",
        "date": "2026-08-15",
        "name": "uht",
        "category": "kopi",
        "amount": 23000
      },
      {
        "id": "6a356917-e415-4e97-ad0e-e44f28af6868",
        "date": "2026-08-15",
        "name": "SKM",
        "category": "kopi",
        "amount": 68000
      },
      {
        "id": "62e58cc1-8878-4e78-8446-7381856fb518",
        "date": "2026-08-15",
        "name": "supplies",
        "category": "dapur",
        "amount": 452000
      },
      {
        "id": "f1582111-9e2c-4041-909e-6d8622a6984e",
        "date": "2026-08-14",
        "name": "UHT",
        "category": "kopi",
        "amount": 23000
      },
      {
        "id": "ac87f962-91dd-44b8-a389-9492d7c45eb4",
        "date": "2026-08-14",
        "name": "gelas 16",
        "category": "kopi",
        "amount": 28000
      },
      {
        "id": "bf9faa1e-8aa5-458b-9b92-4aaabe24b2cc",
        "date": "2026-08-14",
        "name": "es batu",
        "category": "kopi",
        "amount": 17000
      },
      {
        "id": "cd43a778-8962-45b9-9cbe-07178c165962",
        "date": "2026-08-14",
        "name": "bikop",
        "category": "kopi",
        "amount": 75000
      },
      {
        "id": "544dad5d-47da-41dd-ada5-d140fcb41cc4",
        "date": "2026-08-14",
        "name": "UHT",
        "category": "Kopi",
        "amount": 25000
      },
      {
        "id": "8dad07e3-78d2-4e44-a377-fb3a59d9cf80",
        "date": "2026-08-14",
        "name": "Supplies",
        "category": "Dapur",
        "amount": 173000
      },
      {
        "id": "9306bfe8-e3f5-4dac-af3b-b0e73b99034a",
        "date": "2026-08-14",
        "name": "Supplies",
        "category": "Dapur",
        "amount": 120000
      },
      {
        "id": "5b5a0d20-1dc9-4d3b-8944-ceaef5a8a61e",
        "date": "2026-08-14",
        "name": "Milo",
        "category": "Kopi",
        "amount": 52000
      },
      {
        "id": "1097dc05-95d1-4a24-a856-280fd5fe1718",
        "date": "2026-08-14",
        "name": "SKM",
        "category": "Kopi",
        "amount": 68000
      },
      {
        "id": "6dde45cb-b8be-4819-a974-ccf46f84c138",
        "date": "2026-08-12",
        "name": "Es batu",
        "category": "kopi",
        "amount": 17000
      },
      {
        "id": "09994a3b-1d14-4721-8125-ced2bf02b625",
        "date": "2026-08-11",
        "name": "Supplies",
        "category": "Dapur",
        "amount": 110000
      },
      {
        "id": "d4666b8d-f582-46f8-97bd-0706846cb815",
        "date": "2026-08-11",
        "name": "es batu",
        "category": "kopi",
        "amount": 17000
      },
      {
        "id": "6f070645-c207-4b7f-a0ed-1a6f05f15b41",
        "date": "2026-08-11",
        "name": "gelas 14",
        "category": "kopi",
        "amount": 28000
      },
      {
        "id": "ddead6c6-7c84-4a39-8523-97f9227a3022",
        "date": "2026-08-11",
        "name": "Bikop",
        "category": "kopi",
        "amount": 75000
      },
      {
        "id": "da83f951-23b6-4a54-9f66-5671a0644dd8",
        "date": "2026-08-11",
        "name": "Uht",
        "category": "kopi",
        "amount": 24000
      },
      {
        "id": "4ef6a5a0-17fa-44f6-96f8-a475bf2c10a2",
        "date": "2026-08-11",
        "name": "SKM",
        "category": "Kopi",
        "amount": 68000
      },
      {
        "id": "1e253baa-a462-4883-a15d-5b54bbfb2da6",
        "date": "2026-08-11",
        "name": "Air Profil",
        "category": "Maintenance",
        "amount": 60000
      },
      {
        "id": "9156d79c-5d6c-497a-9f7e-1e1b53cd065c",
        "date": "2026-08-11",
        "name": "Sampah",
        "category": "Maintenance",
        "amount": 20000
      },
      {
        "id": "edd63a35-60b1-41e1-b7c5-14ce0d7c2f13",
        "date": "2026-08-10",
        "name": "gelas 18",
        "category": "kopi",
        "amount": 28000
      },
      {
        "id": "eac118a5-139b-4cde-998e-fdbd053d2e63",
        "date": "2026-08-10",
        "name": "Supplies",
        "category": "Dapur",
        "amount": 333000
      },
      {
        "id": "7e3e150c-72c4-4f18-ad15-341780a1dc34",
        "date": "2026-08-09",
        "name": "Supplies",
        "category": "Dapur",
        "amount": 408000
      },
      {
        "id": "044480bb-b7d8-4e6a-927f-3fef3d7b6191",
        "date": "2026-08-08",
        "name": "Es batu",
        "category": "Kopi",
        "amount": 25000
      },
      {
        "id": "ae1be710-d67b-4c6c-9f4f-9ae0978e4ca1",
        "date": "2026-08-08",
        "name": "UHT",
        "category": "Kopi",
        "amount": 24000
      },
      {
        "id": "4a31dcf1-9cc2-4bb2-ad65-f52231d469c7",
        "date": "2026-08-08",
        "name": "SKM",
        "category": "Kopi",
        "amount": 68000
      },
      {
        "id": "a6d61241-750d-4626-89ba-9cbd40c24975",
        "date": "2026-08-08",
        "name": "Supplies",
        "category": "Dapur",
        "amount": 498000
      },
      {
        "id": "ec634c50-4342-4fb8-8896-2a9276d59354",
        "date": "2026-08-08",
        "name": "UHT",
        "category": "Kopi",
        "amount": 23000
      },
      {
        "id": "7204f7c2-2f4b-4b50-8b88-0c5cd4001898",
        "date": "2026-08-07",
        "name": "Gelas panas",
        "category": "kopi",
        "amount": 25000
      },
      {
        "id": "b4131639-c756-40f7-9853-1342a73e0f29",
        "date": "2026-08-07",
        "name": "Bikop",
        "category": "Kopi",
        "amount": 75000
      },
      {
        "id": "61fe5bd6-22cf-41e0-819f-fe07c3128705",
        "date": "2026-08-07",
        "name": "Gelas 14",
        "category": "kopi",
        "amount": 28000
      },
      {
        "id": "fe3fdaf2-99ea-4714-9083-895ea02f2eb3",
        "date": "2026-08-07",
        "name": "Es batu",
        "category": "Kopi",
        "amount": 25000
      },
      {
        "id": "7fa62dd8-0b2f-4aac-8c94-1585695b978d",
        "date": "2026-08-07",
        "name": "UHT",
        "category": "Kopi",
        "amount": 24000
      },
      {
        "id": "6e5b2bc5-632d-41ca-89bc-9d27a94bcf37",
        "date": "2026-08-07",
        "name": "SKM",
        "category": "Kopi",
        "amount": 68000
      },
      {
        "id": "5cd5aa5c-9489-4454-a203-31b744b491e6",
        "date": "2026-08-07",
        "name": "Es Batu",
        "category": "Kopi",
        "amount": 10000
      },
      {
        "id": "dbd63787-ea85-4739-9693-706662cd2bba",
        "date": "2026-08-07",
        "name": "Es Batu",
        "category": "Kopi",
        "amount": 10000
      },
      {
        "id": "78e66f17-5fc5-4632-8af2-08d10aae1262",
        "date": "2026-08-07",
        "name": "Milo",
        "category": "Kopi",
        "amount": 49500
      },
      {
        "id": "2c3fce3e-9f7f-4a09-934e-221a63f7e445",
        "date": "2026-08-07",
        "name": "Supplies",
        "category": "Dapur",
        "amount": 239000
      },
      {
        "id": "4e1e7f72-f2c0-4f01-9752-a3ed6ed26c8d",
        "date": "2026-08-06",
        "name": "Choco Powder",
        "category": "Kopi",
        "amount": 60000
      },
      {
        "id": "5675bbf3-69db-4243-a985-f01623de59a0",
        "date": "2026-08-06",
        "name": "Gelas 16",
        "category": "Kopi",
        "amount": 28000
      },
      {
        "id": "92a02376-0050-480c-aae3-f126f6c85fec",
        "date": "2026-08-06",
        "name": "UHT",
        "category": "Kopi",
        "amount": 23000
      },
      {
        "id": "ea5ff80b-7466-4eba-9233-ca520aa54cf4",
        "date": "2026-08-06",
        "name": "SKM",
        "category": "Kopi",
        "amount": 68000
      },
      {
        "id": "f07223b3-7b22-44bf-a63d-d1b1dee60769",
        "date": "2026-08-06",
        "name": "Supplies",
        "category": "Dapur",
        "amount": 220000
      },
      {
        "id": "7085eca8-9ec0-4dd7-93aa-bf5702cc9a18",
        "date": "2026-08-06",
        "name": "Supplies",
        "category": "Dapur",
        "amount": 96000
      },
      {
        "id": "e729d567-cdec-4916-aa56-cc0a36db69fd",
        "date": "2026-08-06",
        "name": "Es Batu",
        "category": "Kopi",
        "amount": 17000
      },
      {
        "id": "16977626-46df-49fd-848e-700849edf7f1",
        "date": "2026-08-05",
        "name": "Gelas 14",
        "category": "Kopi",
        "amount": 28000
      },
      {
        "id": "c5ca4420-e31d-48e5-8cf1-8f2b315acf63",
        "date": "2026-08-05",
        "name": "Creamer",
        "category": "Kopi",
        "amount": 34000
      },
      {
        "id": "f8d17da1-8de7-4824-af37-5de7c791a82a",
        "date": "2026-08-05",
        "name": "UHT",
        "category": "Kopi",
        "amount": 23000
      },
      {
        "id": "65fc62fc-2013-4cf3-ab28-f97a13eeb5f5",
        "date": "2026-08-05",
        "name": "Beans",
        "category": "Kopi",
        "amount": 75000
      },
      {
        "id": "61b0e3df-fc84-4d67-bc59-1d331c8b81e8",
        "date": "2026-08-05",
        "name": "UHT",
        "category": "Kopi",
        "amount": 24500
      },
      {
        "id": "e3c52cb3-bc17-4e69-9ad1-eda2cea2884b",
        "date": "2026-08-04",
        "name": "Battrei",
        "category": "Kopi",
        "amount": 40000
      },
      {
        "id": "39577d5b-b5df-44a2-a77c-3fd1f847db7a",
        "date": "2026-08-04",
        "name": "SKM",
        "category": "Kopi",
        "amount": 68000
      },
      {
        "id": "4c38403e-d711-43a3-a0dc-6ad2139475c7",
        "date": "2026-08-04",
        "name": "Supplies",
        "category": "Dapur",
        "amount": 207000
      },
      {
        "id": "a04d8aab-4885-45ef-993e-76af680b2173",
        "date": "2026-08-03",
        "name": "Es batu",
        "category": "Kopi",
        "amount": 17000
      },
      {
        "id": "04d07e5f-d7a2-4c25-88ae-b7b373234d24",
        "date": "2026-08-03",
        "name": "UHT",
        "category": "Kopi",
        "amount": 23000
      },
      {
        "id": "c7169c10-3612-4a2b-a3df-a2778f466da9",
        "date": "2026-08-03",
        "name": "Milo",
        "category": "Kopi",
        "amount": 42000
      },
      {
        "id": "715c6fd4-c85c-4a9f-a05f-2a7d9df54ccf",
        "date": "2026-08-03",
        "name": "Maintenance",
        "category": "Banner",
        "amount": 135000
      },
      {
        "id": "ddd7d8e3-99f6-4b30-b91f-f0b260b490c8",
        "date": "2026-08-03",
        "name": "Supllies",
        "category": "Dapur",
        "amount": 290000
      },
      {
        "id": "efeb5345-7b05-4826-9a87-5d396a263da9",
        "date": "2026-08-03",
        "name": "SKM",
        "category": "Kopi",
        "amount": 68000
      },
      {
        "id": "0ec4f1d4-69a5-4f16-94ef-1e310d21f4b7",
        "date": "2026-08-02",
        "name": "Supplies",
        "category": "dapur",
        "amount": 90000
      },
      {
        "id": "3f901e22-a035-4d23-b84f-5358769e37b7",
        "date": "2026-08-02",
        "name": "cup sealer",
        "category": "kopi",
        "amount": 52000
      },
      {
        "id": "0cd3d486-e9cf-4e7d-a71c-6270cc735dea",
        "date": "2026-08-02",
        "name": "gelas 16",
        "category": "kopi",
        "amount": 28000
      },
      {
        "id": "21e67116-539d-4be3-b1bf-d50542ed4cda",
        "date": "2026-08-02",
        "name": "uht",
        "category": "kopi",
        "amount": 23000
      },
      {
        "id": "46c78d30-7f38-4124-ae69-d4861d1c3735",
        "date": "2026-08-01",
        "name": "Supplies",
        "category": "Dapur",
        "amount": 334000
      },
      {
        "id": "6c1368b1-68c4-4fc5-ab40-98c8ceecc2ea",
        "date": "2026-08-01",
        "name": "Gelas 14",
        "category": "Kopi",
        "amount": 28000
      },
      {
        "id": "106c078e-f7dd-4993-87d3-c95988f209d0",
        "date": "2026-08-01",
        "name": "UHT",
        "category": "Kopi",
        "amount": 22500
      },
      {
        "id": "0201565b-2636-4bab-b501-f075b4ba8806",
        "date": "2026-08-01",
        "name": "Bikop 1kg",
        "category": "Kopi",
        "amount": 150000
      }
    ],
    "meta": {
      "txCounter": 3186
    }
  }
}'::jsonb);

-- 3. Categories  (unique on name -> skip existing)
insert into public.categories (name)
select distinct trim(p ->> 'category')
from legacy_backup b, jsonb_array_elements(b.data -> 'data' -> 'products') p
where trim(p ->> 'category') <> ''
on conflict (name) do nothing;

-- 4. Products  (no unique on name -> skip existing by name)
insert into public.products (name, category_id, selling_price, cogs, emoji, active)
select p ->> 'name', c.id, (p ->> 'price')::numeric, 0, '🍽️', true
from legacy_backup b
cross join jsonb_array_elements(b.data -> 'data' -> 'products') p
left join public.categories c on c.name = p ->> 'category'
where not exists (
  select 1 from public.products pr where pr.name = p ->> 'name'
);

-- 5. Orders  (unique order_number -> skip existing)
insert into public.orders (order_number, subtotal, discount, total, status, cashier_id, created_at)
select t ->> 'id', (t ->> 'total_amount')::numeric, 0, (t ->> 'total_amount')::numeric,
       case when t ->> 'status' = 'paid' then 'paid' else 'waiting' end,
       null, (t ->> 'created_at')::timestamptz
from legacy_backup b, jsonb_array_elements(b.data -> 'data' -> 'transactions') t
on conflict (order_number) do nothing;

-- 6. Order items  (no unique column -> skip item if an identical row exists for that order)
insert into public.order_items (order_id, product_id, product_name, unit_price, quantity, note, cogs_at_sale)
select o.id, pr.id, it ->> 'product_name', (it ->> 'price')::numeric, (it ->> 'quantity')::integer, null, 0
from legacy_backup b
cross join jsonb_array_elements(b.data -> 'data' -> 'transactions') t
join public.orders o on o.order_number = t ->> 'id'
cross join jsonb_array_elements(t -> 'items') it
left join public.products pr on pr.name = it ->> 'product_name'
where not exists (
  select 1 from public.order_items oi
  where oi.order_id = o.id
    and oi.product_name = it ->> 'product_name'
    and oi.quantity = (it ->> 'quantity')::integer
    and oi.unit_price = (it ->> 'price')::numeric
);

-- 7. Payments  (unique order_id -> skip existing; only for PAID orders with a method)
insert into public.payments (order_id, method, amount, cash_received, paid_at)
select o.id, lower(t ->> 'payment_method')::public.payment_method,
       (t ->> 'total_amount')::numeric,
       case when lower(t ->> 'payment_method') = 'cash' then (t ->> 'total_amount')::numeric else null end,
       (t ->> 'created_at')::timestamptz
from legacy_backup b
cross join jsonb_array_elements(b.data -> 'data' -> 'transactions') t
join public.orders o on o.order_number = t ->> 'id'
where t ->> 'status' = 'paid' and t ->> 'payment_method' is not null
on conflict (order_id) do nothing;

-- 8. Expenses  (uuid PK -> skip existing)
insert into public.expenses (id, date, name, category, amount)
select (e ->> 'id')::uuid, (e ->> 'date')::date, e ->> 'name', e ->> 'category', (e ->> 'amount')::numeric
from legacy_backup b, jsonb_array_elements(b.data -> 'data' -> 'expenses') e
on conflict (id) do nothing;

-- 9. Verification — totals after this (idempotent) import
select 'products' as tbl, count(*) as total from public.products
union all select 'orders', count(*) from public.orders
union all select 'order_items', count(*) from public.order_items
union all select 'payments', count(*) from public.payments
union all select 'expenses', count(*) from public.expenses;