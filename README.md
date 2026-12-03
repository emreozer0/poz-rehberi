# Poz Rehberi

## Kurulum
1. `npm install`
2. Supabase projesi aç → SQL Editor'de `supabase/schema.sql` dosyasını çalıştır.
3. `.env.local.example` dosyasını `.env.local` olarak kopyala, URL ve anon key'i doldur.
4. Authentication → URL Configuration: Site URL'ine uygulama adresini ekle. E-posta doğrulamasını AÇIK tut (VIP e-posta güvenliği için).
5. Uygulamadan admin e-postanla kayıt ol, doğrula; sonra SQL Editor'de:
   `insert into public.admins (user_id) select id from auth.users where email = 'SENIN_EPOSTAN';`
6. `npm run dev` → telefondan test için HTTPS gerekir (örn. `npx ngrok http 3000` veya Vercel'e deploy).

## Notlar
- `FREE_PER_CATEGORY` değeri `src/lib/poses.ts` içinde (şu an 1; kategori başına 2'den fazla poz ekleyince 2 yap).
- Ödeme: `src/components/PaywallModal.tsx` içindeki `pay()` fonksiyonuna İyzico / Lemon Squeezy bağla; ödeme webhook'u `profiles.plan` ve `pro_until` alanlarını service-role ile güncellemeli.
