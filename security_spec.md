# Security Specification — Nusantara Purba: Kronik Sundaland

## 1. Relationship Mapping & Data Invariants
- **Master Source of Truth**: `/users/{userId}` adalah dokumen induk kepemilikan akun pemain.
- **Subcollection Binding (Master Gate)**: Setiap slot simpanan cloud `/users/{userId}/saves/{slotId}` hanya boleh dibaca, ditulis, atau dihapus jika dokumen induk `/users/{userId}` benar-benar ada (`exists(...)`) dan memiliki `uid == request.auth.uid`.
- **No Unauthenticated / Unverified Writes**: Seluruh operasi tulis wajib `request.auth != null && request.auth.token.email_verified == true`.
- **No Cross-User Access & No PII Leak**: Tidak ada akses baca lintas akun (`allow list` di `/users` ditolak total; `get` dan `list` di `/users/{userId}/saves` wajib mencocokkan `request.auth.uid == userId` dan `resource.data.ownerId == request.auth.uid`).
- **Strict Slot Allowlist & Native Map Storage**: Hanya 3 slot sah (`slot-1`, `slot-2`, `slot-3`), tanpa `JSON.stringify` untuk payload state (disimpan sebagai native Firestore Map & List dengan batas ukuran array yang ketat).
- **Immutable Audit Fields & Server Timestamps**: `uid`, `ownerId`, `slotId`, dan `createdAt` tidak dapat diubah setelah dibuat; `createdAt` (saat create) dan `updatedAt` (saat create/update) wajib sama dengan `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated Read/Write**: Mengakses `/users/u1/saves/slot-1` tanpa token auth.
2. **Unverified Email Write**: Pengguna terautentikasi namun `email_verified: false` mencoba membuat profil atau menyimpan game.
3. **Cross-User Read (PII/Save Leak)**: User `u2` mencoba `get` atau `list` pada `/users/u1` atau `/users/u1/saves`.
4. **Identity Spoofing on Create**: User `u1` mencoba membuat `/users/u1/saves/slot-1` dengan `ownerId: "u2"`.
5. **Orphaned Save Write (Master Gate Bypass)**: User `u1` mencoba menulis `/users/u1/saves/slot-1` sebelum dokumen induk `/users/u1` dibuat.
6. **Shadow Field Injection (Create/Update)**: Mengirim field tambahan tak dikenal seperti `isAdmin: true` atau `isVerified: true` pada profil atau save.
7. **ID Poisoning / Oversized Path ID**: Mencoba menulis ke `/users/u1/saves/slot-1;drop_table` atau slot tak dikenal seperti `slot-99`.
8. **Immutable Field Tampering**: Mencoba mengubah `ownerId`, `slotId`, atau `createdAt` saat melakukan `update` save.
9. **Client Timestamp Forgery**: Mengirim `updatedAt` dengan timestamp palsu (bukan `serverTimestamp()` / `request.time`).
10. **Value & Type Poisoning**: Mengirim `turn: "999"` (string), `population: 99999` (melebihi batas 500), atau `tribeName` 1000 karakter (melebihi batas 24).
11. **Array Exhaustion / Invalid Map Shape**: Mengirim `state.tiles` dengan panjang 5000 (bukan 576) atau `state.chronicle` > 60 elemen untuk memicu *Denial of Wallet*.
12. **Blanket Collection Enumeration**: Mencoba `list` pada `/users` untuk mengambil daftar seluruh pemain.
