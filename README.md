# STUDYHERE

STUDY**HERE** · PRINT**HERE**: kareli kâğıt hissi veren, pembe-mavi bir çalışma ajandası. TYT ve AYT (Sayısal, Eşit Ağırlık, Sözel, Dil) için başladı ama her türlü sınav ve ders çalışma düzeni için kullanılabilir.

## Neler var

- **Ajanda:** Günlük, haftalık ve aylık görünüm. Haftalık görünümde günlerin altında çalışılan konular yazar (ör. Pazartesi: Sözcükte Anlam, Trigonometri, Basit Makineler) ve haftanın tüm konuları programın altında listelenir.
- **Saat ve mola düzeni:** Gün sayfasındaki “Saatleri düzenle” ile blok saatleri, mola saatleri ve mola adları değiştirilir. Değişiklik yalnızca o güne, haftanın o gününe ya da her güne uygulanabilir; yeni mola eklenebilir.
- **Kaynaklarım**
  - *Kitaplığım:* Kitaplar ders ders rafa dizilir. “+ Kitap ekle” ile adı yazılan kitabın kapağını ve konu listesini yapay zekâ bulur (Google Books + web araması). “Programa ekle” ile kitabın konuları seçilen günlere dağıtılır: “Trigonometri (1/2) — 345 AYT Matematik: konu özetini oku, testleri çöz”. Günlük soru görevlerine de kitabın adı yazılır.
  - *Videolarım:* YouTube video ya da oynatma listesi bağlantısı yapıştırılır; videolar okunur, yapay zekâ ders ve konulara ayırır, günde kaç video izleneceğini önerir. Programdaki videolar site içinde açılır, “İzledim” ile işaretlenir.
  - *Hazır programlar:* TYT + AYT Sayısal, Eşit Ağırlık, Sözel ve TYT + YDT Dil için günde yaklaşık 3 saatlik basit programlar. Ayrıca video listeli yoğun “Sayısal Derece Programı”.
- **Odak:** Saat, zamanlayıcı (25+5, 50+10, 90+15 ya da özel) ve kronometre. Dönen motivasyon sözleri, ekranın altında saate göre programdaki o anki madde ve seçilen görev, tam ekran, ekranın kapanmasını önleme, odak süresi kaydı.
- **Çalışma odası:** Ders ve konu seçilir, aynı konuyu çalışan en fazla 4 kişiyle aynı odaya eşleşilir. Sohbet, fotoğraflı soru paylaşma, soruyu yanıtlama ve “çözüldü” işaretleme, uygunsuz mesajı bildirme.
- **STUDYHERE+:** Ücretsiz destek paketi (ajanda, kitaplık, hazır programlar, deneme analizleri; her şey kullanıcının kontrolünde) ve 3 paket: Uzman Danışman, Derece Öğrencisi, Yapay Zekâ Asistanı. Paket onaylanınca koç öğrencinin hesabını açıp programını uzaktan düzenler. Danışman ve derece öğrencisi hesaplarının kendi profil sayfası ve “Öğrencilerim” sayfası vardır.
- **Yönetim paneli:** Paket başvurularını onaylama, rol verme (danışman / derece öğrencisi), doğrudan paket tanımlama, çalışma odası bildirimleri. Ödeme sistemi henüz bağlı değil; ödeme alındıktan sonra başvuru panelden onaylanır.
- **Denemeler:** Ayrı TYT ve AYT sayfaları, net hesabı, grafikler, hata türü analizi.
- **Profilim:** Kişisel bilgiler, hedefler, bu haftanın özeti (soru, görev, odak, seri), paket ve koç kartı, TYT ve AYT sınav tarihleri, günün sözü (sözleri site seçer), haftalık günlük, kağıt teması.
- **Kağıt temaları:** Beyaz kağıt, saman kağıdı, siyah kağıt.
- **Üyelik:** Kayıt → e-postaya 6 haneli doğrulama kodu → giriş. Şifremi unuttum, şifre değiştirme.

## Çalıştırma (kendi bilgisayarında)

Gereken tek şey Node.js 22.13 veya üstü. Ek paket kurulmaz.

```powershell
cd "C:\Users\belin\OneDrive\Desktop\yks27\site"
node server.js
```

Sonra tarayıcıda http://localhost:3000 adresini aç.

## Ayarlar (ortam değişkenleri)

Hiçbir şey ayarlanmazsa site yerelde çalışır: veriler `data/yks.db` dosyasında tutulur, doğrulama kodları sunucu penceresine yazılır. Değişkenlerin tam listesi `.env.example` dosyasında.

| Değişken | Ne işe yarar |
|---|---|
| `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` | Verileri Turso bulut veritabanında tutar (Render için gerekli). |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | **Önerilen e-posta yöntemi.** Site sahibinin Gmail hesabı Google OAuth ile bağlanır (`/admin/eposta`); doğrulama kodları Gmail API ile o hesaptan gider. HTTPS kullandığı için Render'da da çalışır. |
| `GMAIL_REFRESH_TOKEN`, `GMAIL_SENDER` | Yerelde bağlanan Gmail hesabını canlıya taşır. Değerleri `node scripts/gmail-token.js` verir. Gizli tutulmalı. |
| `NODE_ENV=production` | Canlı mod: doğrulama kodları hiçbir zaman loglara yazılmaz; e-posta ayarı yoksa kayıt güvenli bir hatayla durur. `render.yaml` bunu ayarlar. |
| `ADMIN_USERNAMES` | Canlı sitede yönetim panelini (paket onayları, roller, bildirimler) ve `/admin/eposta` sayfasını bu kullanıcı adlarına açar. Tanımlanmazsa canlıda kimse yönetici olmaz; paketleri onaylamak için kendi kullanıcı adını yaz. Yerelde bilgisayarın sahibi zaten yöneticidir. |
| `MAIL_FROM` | E-postalarda görünen gönderen adı, ör. `STUDYHERE <adres@gmail.com>`. |
| `BREVO_API_KEY` | Alternatif: Brevo ile gönderim. |
| `SMTP_*` | Gmail uygulama şifresiyle gönderim. Yalnızca kendi bilgisayarında çalışır; Render ve Railway SMTP portlarını engeller. |
| `ANTHROPIC_API_KEY` | STUDYHERE AI sohbetini, kitap kapağı aramasını ve video analizini açar. Sohbet yalnızca Yapay Zekâ paketi olanlara (ve koçlara, yöneticilere) açıktır. console.anthropic.com’dan alınır, kullanım kadar ücretlidir. Yoksa sohbet balonu “henüz ayarlanmadı” der, site geri kalanıyla çalışır. |
| `YOUTUBE_API_KEY`, `GOOGLE_BOOKS_API_KEY` | İsteğe bağlı. YouTube anahtarı uzun oynatma listelerini eksiksiz okur; yoksa sayfanın ilk 100 videosu okunur. |
| `AI_MODEL`, `AI_DAILY_LIMIT` | İsteğe bağlı: model (varsayılan `claude-opus-5-5`) ve kullanıcı başına günlük mesaj sınırı (varsayılan 40). |
| `COOKIE_SECURE=1`, `TRUST_PROXY=1` | HTTPS arkasında yayınlanınca (Render bunları `render.yaml` ile ayarlar). |

## Doğrulama e-postaları: Gmail + Google OAuth

1. [Google Cloud](https://console.cloud.google.com/projectcreate)'da bir proje aç ve **Gmail API**'yi etkinleştir.
2. **Google Auth Platform** (OAuth izin ekranı): uygulama adı ve destek e-postası ver, kitle **Harici**. Sonra uygulamayı **Yayınla** (In production). Yayınlanmazsa bağlantı 7 günde sona erer.
3. **İstemciler → İstemci oluştur:** tür **Web uygulaması**. Yetkili yönlendirme URI'lerine şunları ekle:
   - `http://localhost:3000/oauth/google/callback`
   - `https://<render-adresin>.onrender.com/oauth/google/callback` (yayına alınca)
4. Çıkan istemci kimliğini ve gizli anahtarı `.env` dosyasına `GOOGLE_CLIENT_ID` ve `GOOGLE_CLIENT_SECRET` olarak yaz; sunucuyu yeniden başlat.
5. `http://localhost:3000/admin/eposta` → **Google ile bağlan** → Gmail hesabını seç → "e-posta gönder" iznini onayla. Uygulama Google tarafından doğrulanmadığı için uyarı çıkarsa **Gelişmiş → (uygulama adı) sayfasına git** de.
6. Yeni bir kullanıcıyla kayıt olup kodun e-postaya geldiğini kontrol et. Artık her yeni üyenin kodu e-postasına gider.

Gmail kişisel hesaplarda günde yaklaşık 500 e-posta gönderebilir.

## İnternette yayınlama: Render (ücretsiz) + Turso

1. **Turso:** turso.tech → hesap aç → yeni veritabanı (bölge: Frankfurt) → veritabanı sayfasından **URL** (`libsql://...`) ve **token** al.
2. **GitHub:** Bu klasörü özel (private) bir depoya gönder. `.env` ve `data/` gönderilmez.
3. **Anthropic:** console.anthropic.com → hesap aç → kredi yükle → *API Keys* bölümünden anahtar oluştur (`sk-ant-` ile başlar).
4. **Gmail değerleri:** Proje klasöründe `node scripts/gmail-token.js` çalıştır. Çıkan `GMAIL_REFRESH_TOKEN` ve `GMAIL_SENDER` değerlerini not et (gizli).
5. **Render:** render.com → GitHub ile giriş → *New → Blueprint* → depoyu seç. `render.yaml` hazır; senden şunları ister: `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GMAIL_REFRESH_TOKEN`, `GMAIL_SENDER` ve `ANTHROPIC_API_KEY`.
6. Kurulum bitince site `https://<servis-adın>.onrender.com` gibi bir adreste açılır ve doğrulama kodları ilk andan itibaren e-postayla gider. Yönetici sayfası canlıda kapalı kalır.
7. **Google uygulamasını yayınla:** Google Auth Platform → Branding'e sitenin adresini ve `/gizlilik.html` sayfasını yaz, Audience'tan **Publish app** de. Sonra yerelde Gmail'i bir kez daha bağla ve 4. adımdaki değerleri Render'da güncelle (test modundaki bağlantı 7 günde sona erer).

Ücretsiz Render servisi 15 dakika kullanılmayınca uyur. Uykudan sonraki ilk açılış yaklaşık 1 dakika sürer, sonra normal hızda çalışır. Veriler Turso'da durduğu için uyku ya da yeniden yükleme veri kaybettirmez.

## Yedek

- **Turso kullanıyorsan:** Turso panelinden veritabanının dökümünü alabilirsin.
- **Yerelde çalışıyorsan:** `data/yks.db` dosyasını kopyalaman yeterli. Sunucu çalışırken kopyalayacaksan `-wal` ve `-shm` dosyalarını da al.

## Kontrol

```powershell
node scripts/check-plan.js
```

Bu komut programı üretir ve özetini yazar: evreler, günlük hedefler, deneme sayıları ve dağıtılan video sayısı.
