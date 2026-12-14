# Entity relationship model

Matches `api/prisma/schema.prisma`. Updated for M2 (changes since the M0 proposal are listed below the diagram).

```mermaid
erDiagram
  USER ||--o{ ORDER : places
  ORDER ||--|{ ORDER_ITEM : contains
  PRODUCT ||--o{ ORDER_ITEM : "ordered as"

  USER {
    int id PK
    string email UK
    string passwordHash
    string fullName
    string role "CUSTOMER or ADMIN"
    datetime createdAt
  }
  PRODUCT {
    int id PK
    string name
    string description
    decimal price
    string category "BOUQUET, SINGLE_STEM or ADD_ON"
    string imageUrl
    string_array materials
    boolean isAvailable
    datetime createdAt
  }
  ORDER {
    int id PK
    int userId FK
    string status "PENDING, PREPARING, READY, COMPLETED or CANCELLED"
    string deliveryMethod "PICKUP or DELIVERY"
    string deliveryAddress "only for DELIVERY"
    datetime scheduledTime
    decimal totalPrice
    datetime createdAt
  }
  ORDER_ITEM {
    int id PK
    int orderId FK
    int productId FK
    int quantity
    decimal unitPrice
    string wrappingColor
    string ribbonColor
    string cardType "NONE, STANDARD or PREMIUM"
    string customNote
  }
```

## Relations

| Relation | Kind | Delete rule |
|---|---|---|
| USER places ORDER | 1-N | A user with orders cannot be deleted (Restrict, the API answers 409) |
| ORDER contains ORDER_ITEM | 1-N | Deleting an order deletes its items (Cascade) |
| PRODUCT is ordered as ORDER_ITEM | 1-N | A product that was ordered cannot be deleted (Restrict, 409): hide it with `isAvailable = false` |
| ORDER and PRODUCT (through ORDER_ITEM) | N-N | ORDER_ITEM is the join table; see [m2-explain.md](m2-explain.md) |

Roles: CUSTOMER, ADMIN. Order status: PENDING, PREPARING, READY, COMPLETED (and CANCELLED, set by the daily cron job). Delivery method: DELIVERY, PICKUP.

## Changes since M0

- `PRODUCT.materials` (a list of text) was added: the Vue product page already shows it.
- `ORDER.deliveryAddress` was added (null for PICKUP): the checkout form already asks for it.
- `ORDER_ITEM.unitPrice` is the price when ordered; `ORDER.totalPrice` and `unitPrice` are calculated by the server.
- `USER.email` is unique and always lower case. `PRODUCT.createdAt` was added.
- The diagram now uses one attribute per line, which is the syntax Mermaid expects.
