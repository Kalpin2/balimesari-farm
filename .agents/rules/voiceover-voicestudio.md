# Aturan Voice Over (V/O) — Wajib VoiceStudio

Setiap kali diminta membuat atau memproduksi **Voice Over (V/O)**:

1. **Wajib Tanya Voice Dulu (Jika Belum Disebutkan):**
   - Jika user belum menyebutkan nama voice yang ingin dipakai, **wajib tanya terlebih dahulu** voice mana dari VoiceStudio yang akan digunakan sebelum merender audio.
   - Cek daftar voice yang tersedia via VoiceStudio CLI (`C:\Users\MSI\AppData\Local\Programs\VoiceStudio\resources\cli\voicestudio.exe voices list --json`) agar pilihan yang ditawarkan akurat.
2. **Wajib Gunakan VoiceStudio:**
   - Seluruh sintesis audio V/O wajib dijalankan menggunakan **VoiceStudio** (`voicestudio.exe speak --voice <nama-voice> ...`), bukan engine TTS lain seperti `edge-tts`, kecuali user secara eksplisit meminta sebaliknya.
   - Pastikan server VoiceStudio aktif (`voicestudio.exe status`), dan lakukan post-processing audio bersih (*clean dry voice*, tanpa BGM kecuali diminta).
