"use client";

import { useSyncExternalStore } from "react";
import { idCase } from "./i18n-case";

// ponytail: copy is authored in English in the components; Indonesian is a lookup by exact
// English string. Static text is swapped in the DOM, animated text calls t(). A missing key
// simply stays English. Move to per-locale routes if the site needs SEO in Indonesian.
export type Lang = "en" | "id";
const KEY = "lang";

export function getLang(): Lang {
  if (typeof window === "undefined") return "en";
  return localStorage.getItem(KEY) === "id" ? "id" : "en";
}
export function setLang(lang: Lang) {
  localStorage.setItem(KEY, lang);
  sessionStorage.setItem("skip-intro", "1");
  location.reload();
}
export function useLang(): Lang {
  return useSyncExternalStore(() => () => {}, getLang, () => "en");
}
export function useT() {
  const lang = useLang();
  return (s: string) => (lang === "id" ? id[s] ?? s : s);
}

const ATTRS = ["aria-label", "placeholder", "alt", "title"] as const;
/** Translate static text and labels under root, in place. */
export function translateDom(root: ParentNode) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const raw = node.textContent ?? "";
    const key = raw.replace(/\s+/g, " ").trim();
    const value = key && id[key];
    if (value && value !== key) node.textContent = raw.replace(key, value);
  }
  root.querySelectorAll?.<HTMLElement>("[aria-label],[placeholder],[alt],[title]").forEach(el => {
    for (const a of ATTRS) { const v = el.getAttribute(a)?.trim(); const next = v && id[v]; if (next && next !== v) el.setAttribute(a, next); }
  });
}

export const id: Record<string, string> = {
  // Navigation and shared
  "Thinking": "Berpikir",
  "Thought for": "Berpikir selama",
  "Loading portfolio": "Memuat portofolio",
  "Portfolio ready": "Portofolio siap",
  "Backend engineering · Go": "Rekayasa backend · Go",
  "Skip to content": "Lewati ke konten",
  "About": "Tentang",
  "Projects": "Proyek",
  "Experience": "Pengalaman",
  "Explore": "Jelajahi",
  "Contact": "Kontak",
  "Toggle menu": "Buka atau tutup menu",
  "Back to the top": "Kembali ke atas",
  "Back to home": "Kembali ke beranda",
  "Social links": "Tautan media sosial",
  "Email anggaragera@gmail.com": "Kirim email ke anggaragera@gmail.com",
  // Intro
  "Reading the problem first.": "Pahami masalahnya dulu.",
  "Who owns this rule?": "Siapa pemilik aturan ini?",
  "Make every retry safe.": "Pastikan setiap retry aman.",
  "Measure before tuning.": "Ukur sebelum mengoptimalkan.",
  "Build calm systems.": "Bangun sistem yang tenang.",
  // Hero
  "Open to opportunities": "Terbuka untuk peluang baru",
  "Complex rules.": "Aturan yang rumit.",
  "Calm systems.": "Sistem yang tenang.",
  "I'm Gera Anggara Putra. I build Go services for HRIS, payments, and operations where correctness, resilience, and clear production signals matter.":
    "Saya Gera Anggara Putra. Saya membangun layanan Go untuk HRIS, pembayaran, dan operasional, di mana ketepatan, ketahanan, dan visibilitas produksi yang jelas sangat penting.",
  "Explore selected work": "Lihat karya pilihan",
  "Get in touch": "Hubungi saya",
  "3+ years": "3+ tahun",
  "building backend systems": "membangun sistem backend",
  "10+ projects": "10+ proyek",
  "across product and client work": "untuk produk dan klien",
  "Reading the failure modes…": "Membaca kemungkinan kegagalan…",
  "Making retries idempotent…": "Membuat retry menjadi idempoten…",
  "Drawing service boundaries…": "Menentukan batas antarlayanan…",
  "Adding the signals to debug it…": "Menambahkan sinyal untuk debugging…",
  "correct, observable, recoverable": "tepat, terpantau, bisa pulih",
  "How I build": "Cara saya membangun",
  "Across selected work": "Dari karya pilihan",
  "Architecture": "Arsitektur",
  "Workflows": "Alur kerja",
  "Operations": "Operasional",
  "Service ownership and secure access": "Kepemilikan layanan dan akses yang aman",
  "Clear boundaries make complex work maintainable.": "Batas yang jelas membuat sistem rumit tetap mudah dirawat.",
  "Across HRIS, parking, and operational platforms, I focus on who owns each rule, where an action is processed, and how services exchange trusted context.":
    "Di platform HRIS, parkir, dan operasional, saya fokus pada siapa pemilik setiap aturan, di mana sebuah aksi diproses, dan bagaimana layanan bertukar konteks yang tepercaya.",
  "Entry point": "Pintu masuk",
  "Identity": "Identitas",
  "Domain rules": "Aturan domain",
  "Outcome": "Hasil",
  "Principles drawn from shipped systems": "Prinsip dari sistem yang sudah berjalan",
  "See the work ↗": "Lihat karyanya ↗",
  "Thoughtful architecture": "Arsitektur yang matang",
  "Reliable workflows": "Alur kerja yang andal",
  "Observable systems": "Sistem yang terpantau",
  "Built to last": "Dibangun untuk bertahan",
  "Explore backend engineering approach": "Lihat pendekatan rekayasa backend",
  "Thoughtful architecture, reliable workflows, observable systems, built to last": "Arsitektur yang matang, alur kerja yang andal, sistem yang terpantau, dibangun untuk bertahan",
  // About
  "About the engineer": "Tentang saya",
  "Backend first.": "Backend lebih dulu.",
  "People and outcomes always.": "Manusia dan hasil selalu utama.",
  "I learned Go during my internship at PLABS.ID in 2023. Over the next two years, I progressed to Software Engineer and built backend systems for client operations, including travel requests and warehouse inventory.":
    "Saya belajar Go saat magang di PLABS.ID pada 2023. Dalam dua tahun berikutnya, saya naik menjadi Software Engineer dan membangun sistem backend untuk operasional klien, termasuk pengajuan perjalanan dinas dan inventaris gudang.",
  "Today I work on backend services at Nusapala across HRIS, parking membership, asset tracking, and observability. My focus is the part users rarely see: rules that stay correct, integrations that recover, and behavior the team can investigate.":
    "Kini saya mengerjakan layanan backend di Nusapala untuk HRIS, membership parkir, pelacakan aset, dan observability. Fokus saya ada pada bagian yang jarang dilihat pengguna: aturan yang tetap benar, integrasi yang bisa pulih, dan perilaku sistem yang bisa ditelusuri tim.",
  "Years shipping Go": "Tahun dengan Go",
  "Product domains": "Domain produk",
  "Primary language": "Bahasa utama",
  "See them in real systems": "Lihat penerapannya di sistem nyata",
  "Working principles": "Prinsip kerja",
  "Rules have an owner.": "Setiap aturan punya pemilik.",
  "I separate reference data, business rules, and transaction processing so each service has a clear responsibility.":
    "Saya memisahkan data referensi, aturan bisnis, dan pemrosesan transaksi agar setiap layanan punya tanggung jawab yang jelas.",
  "Retries need a plan.": "Retry butuh rencana.",
  "Signed requests, idempotency, and transactional updates protect workflows from duplicate or partial outcomes.":
    "Request yang ditandatangani, idempotensi, dan pembaruan transaksional melindungi alur kerja dari hasil ganda atau setengah jadi.",
  "Investigate from evidence.": "Selidiki dari bukti.",
  "Request IDs, structured logs, metrics, and dashboards turn incidents into questions the team can answer.":
    "Request ID, structured log, metrik, dan dashboard mengubah insiden menjadi pertanyaan yang bisa dijawab tim.",
  "Idempotency": "Idempotensi",
  "Transactions": "Transaksi",
  "Queues": "Antrean",
  "Service boundaries": "Batas layanan",
  // Projects
  "Selected work": "Karya pilihan",
  "Selected backend work.": "Karya backend pilihan.",
  "HR operations, payments, and client platforms. The problems I worked on, the implementation, and the engineering decisions behind each project.":
    "Operasional HR, pembayaran, dan platform klien. Masalah yang saya tangani, implementasinya, dan keputusan teknis di balik setiap proyek.",
  "Featured case study": "Studi kasus utama",
  "01 / HRIS platform": "01 / Platform HRIS",
  "A multi-company HR platform built across four Go application services and an observability stack. My work connects API security, approvals, online and offline attendance, patrol, payroll accuracy, reporting, and production visibility.":
    "Platform HR multi-perusahaan yang dibangun dari empat layanan aplikasi Go dan satu stack observability. Pekerjaan saya mencakup keamanan API, persetujuan, absensi online dan offline, patroli, akurasi payroll, laporan, dan visibilitas produksi.",
  "Read the case study": "Baca studi kasusnya",
  "Access, routing, resilience": "Akses, routing, ketahanan",
  "Rules and reference data": "Aturan dan data referensi",
  "Requests, payroll, performance": "Pengajuan, payroll, kinerja",
  "Read models, payslip documents": "Read model, dokumen slip gaji",
  "Metrics, logs, alerts": "Metrik, log, peringatan",
  "More selected work": "Karya pilihan lainnya",
  "projects": "proyek",
  "Parking membership": "Membership parkir",
  "Mobile APIs for parking memberships, transactions, user profiles, payments, and location-based data synchronization.":
    "API mobile untuk membership parkir, transaksi, profil pengguna, pembayaran, dan sinkronisasi data berbasis lokasi.",
  "Asset management": "Manajemen aset",
  "Internal asset tracking backend for inventory workflows, asset registration, and reliable operational data management.":
    "Backend pelacakan aset internal untuk alur inventaris, pendaftaran aset, dan pengelolaan data operasional yang andal.",
  "Mobile backend": "Backend mobile",
  "Backend APIs for a mobile application supporting general operational features and mobile-first user flows.":
    "API backend untuk aplikasi mobile yang mendukung fitur operasional umum dan alur pengguna yang mengutamakan mobile.",
  "Distributed operations": "Operasional terdistribusi",
  "Microservice-based goods inflow and outflow system used by internal teams and external vendors.":
    "Sistem keluar-masuk barang berbasis microservice yang digunakan tim internal dan vendor eksternal.",
  "Approval workflows": "Alur persetujuan",
  "Internal request and budget control application for 1,000+ employees across operational divisions.":
    "Aplikasi pengajuan dan kontrol anggaran internal untuk lebih dari 1.000 karyawan di berbagai divisi operasional.",
  "Explore all": "Lihat semua",
  "UNARA People links": "Tautan UNARA People",
  "Open UNARA People on Website (new tab)": "Buka situs UNARA People (tab baru)",
  "Open UNARA People on Google Play (new tab)": "Buka UNARA People di Google Play (tab baru)",
  "Open UNARA People on App Store (new tab)": "Buka UNARA People di App Store (tab baru)",
  "Four application services and one observability stack in the UNARA People case study": "Empat layanan aplikasi dan satu stack observability dalam studi kasus UNARA People",
  "View MyNusapala details": "Lihat detail MyNusapala",
  "MyNusapala links": "Tautan MyNusapala",
  "Open MyNusapala on Google Play (new tab)": "Buka MyNusapala di Google Play (tab baru)",
  "Open MyNusapala on App Store (new tab)": "Buka MyNusapala di App Store (tab baru)",
  "View UNARA Asset details": "Lihat detail UNARA Asset",
  "UNARA Asset links": "Tautan UNARA Asset",
  "Open UNARA Asset on Website (new tab)": "Buka situs UNARA Asset (tab baru)",
  "View Jangum details": "Lihat detail Jangum",
  "View SEZ Solution details": "Lihat detail SEZ Solution",
  "View Tawada Budget Control details": "Lihat detail Tawada Budget Control",
  // Experience
  "The work behind the projects.": "Pekerjaan di balik proyek.",
  "From client applications at PLABS.ID to independently engineering HR services at Nusapala. Two teams, with a closer look at what I built in each.":
    "Dari aplikasi klien di PLABS.ID hingga membangun layanan HR secara mandiri di Nusapala. Dua tim, dengan gambaran lebih dekat tentang apa yang saya bangun di masing-masing.",
  "Jul 2025 – Present": "Jul 2025 – Sekarang",
  "Current role": "Posisi saat ini",
  "I build Go services for web and mobile teams. I turn functional specifications into API contracts, database transactions and unit tests for the business rules behind each endpoint.":
    "Saya membangun layanan Go untuk tim web dan mobile. Saya menerjemahkan spesifikasi fungsional menjadi kontrak API, transaksi database, dan unit test untuk aturan bisnis di balik setiap endpoint.",
  "View responsibilities & projects": "Lihat tanggung jawab & proyek",
  "Hide responsibilities & projects": "Sembunyikan tanggung jawab & proyek",
  "I independently engineered the backend for the SaaS administration tools, web HR workspace and employee app. The gateway validates access, Master holds company rules, Transaction processes attendance, requests, approvals and payroll, and Report serves results and payslips. For attendance sync and payroll, I use transactions and retry-safe processing to keep a repeated request from applying the same change twice.":
    "Saya membangun sendiri backend untuk tools administrasi SaaS, workspace HR berbasis web, dan aplikasi karyawan. Gateway memvalidasi akses, Master menyimpan aturan perusahaan, Transaction memproses absensi, pengajuan, persetujuan, dan payroll, sementara Report menyajikan hasil dan slip gaji. Untuk sinkronisasi absensi dan payroll, saya memakai transaksi dan pemrosesan yang aman untuk retry agar request yang terulang tidak menerapkan perubahan yang sama dua kali.",
  "I refactored parking membership APIs from Laravel to Go, restructuring queries and request handling to improve response times. I integrated Xendit and Midtrans for membership payments and GoPay linking, and routed requests to the appropriate parking location while keeping local records in sync.":
    "Saya memindahkan API membership parkir dari Laravel ke Go, menyusun ulang query dan penanganan request untuk mempercepat waktu respons. Saya mengintegrasikan Xendit dan Midtrans untuk pembayaran membership dan penautan GoPay, serta mengarahkan request ke lokasi parkir yang tepat sambil menjaga data lokal tetap sinkron.",
  "Engineering practice": "Praktik engineering",
  "I document REST APIs in Swagger and maintain reusable Go templates with routing, middleware, unit tests and Docker Compose environments. I review code and mentor colleagues on Go implementation. When an operation fails, I trace requests through logs, metrics and database queries.":
    "Saya mendokumentasikan REST API di Swagger dan merawat template Go yang bisa dipakai ulang, lengkap dengan routing, middleware, unit test, dan environment Docker Compose. Saya melakukan code review dan membimbing rekan dalam implementasi Go. Saat sebuah operasi gagal, saya menelusuri request melalui log, metrik, dan query database.",
  "Read the UNARA People case study": "Baca studi kasus UNARA People",
  "Intern → Junior → Software Engineer": "Magang → Junior → Software Engineer",
  "At PT Padjadjaran Teknologi Informasi, I progressed from intern to Software Engineer. My client work included Tawada’s internal travel and budget requests, with divisional approvals and Epicor synchronization, and a warehouse system that tracked shipments and supported RFID stock counts.":
    "Di PT Padjadjaran Teknologi Informasi, saya berkembang dari magang hingga Software Engineer. Proyek klien saya meliputi pengajuan perjalanan dinas dan anggaran internal Tawada, dengan persetujuan per divisi dan sinkronisasi Epicor, serta sistem gudang yang melacak pengiriman dan mendukung stock opname dengan RFID.",
  "Software Engineer · Feb 2024 – May 2025": "Software Engineer · Feb 2024 – Mei 2025",
  "I designed schemas and tuned queries across PostgreSQL, MySQL, Microsoft SQL Server and Oracle. I wrote scheduled jobs in Go, used goroutines for concurrent work and Redis to cache repeated reads. I also built Next.js API routes for a conference tool, documented APIs in Postman and integrated Firebase Cloud Messaging and Google Cloud Storage.":
    "Saya merancang skema dan mengoptimalkan query di PostgreSQL, MySQL, Microsoft SQL Server, dan Oracle. Saya menulis scheduled job di Go, memakai goroutine untuk pekerjaan konkuren, dan Redis untuk cache data yang sering dibaca. Saya juga membangun API route Next.js untuk aplikasi konferensi, mendokumentasikan API di Postman, serta mengintegrasikan Firebase Cloud Messaging dan Google Cloud Storage.",
  "Working across teams": "Bekerja lintas tim",
  "I clarified requirements with project managers, agreed on API payloads with frontend engineers, and worked through deployment and usability questions with DevOps and designers. We tracked delivery in Lark.":
    "Saya memperjelas kebutuhan bersama project manager, menyepakati payload API dengan frontend engineer, dan menyelesaikan urusan deployment serta kegunaan bersama DevOps dan desainer. Kami memantau progres pengerjaan di Lark.",
  "Junior Software Engineer · Sep 2023 – Feb 2024": "Junior Software Engineer · Sep 2023 – Feb 2024",
  "I designed PostgreSQL tables and built Go REST APIs, tracked sprint work in Jira, reviewed code and maintained technical documentation. I mentored vocational students through their first backend project. Within three months they could build CRUD APIs with JWT authentication.":
    "Saya merancang tabel PostgreSQL dan membangun REST API dengan Go, memantau sprint di Jira, melakukan code review, dan merawat dokumentasi teknis. Saya membimbing siswa SMK dalam proyek backend pertama mereka. Dalam tiga bulan, mereka sudah bisa membangun CRUD API dengan autentikasi JWT.",
  "Software Engineer Intern · May 2023 – Sep 2023": "Software Engineer Intern · Mei 2023 – Sep 2023",
  "I learned Go through hands-on API and database work, debugging requests and refining queries. I also maintained Laravel backends, which gave me experience reading and changing an existing application alongside writing new Go code.":
    "Saya belajar Go langsung lewat pekerjaan API dan database, men-debug request dan memperbaiki query. Saya juga merawat backend Laravel, yang memberi saya pengalaman membaca dan mengubah aplikasi yang sudah ada sambil menulis kode Go baru.",
  "Work experience": "Pengalaman kerja",
  "Technologies used": "Teknologi yang digunakan",
  // Stack
  "Select a station to explore its tools.": "Pilih stasiun untuk melihat tools-nya.",
  "Technology stations": "Stasiun teknologi",
  "Backend Mindset": "Pola pikir backend",
  "Data Layer": "Lapisan data",
  "Cloud & Integrations": "Cloud & integrasi",
  "Collaboration": "Kolaborasi",
  "Backend Mindset tools": "Tools pola pikir backend",
  "Data Layer tools": "Tools lapisan data",
  "Delivery tools": "Tools delivery",
  "Cloud & Integrations tools": "Tools cloud & integrasi",
  "Observability tools": "Tools observability",
  "Collaboration tools": "Tools kolaborasi",
  // Education
  "Education": "Pendidikan",
  "Education & foundations.": "Pendidikan & fondasi.",
  "Vocational training in Bandung, Indonesia, with a focus on web applications and relational databases.":
    "Pendidikan kejuruan di Bandung, Indonesia, dengan fokus pada aplikasi web dan database relasional.",
  "I studied how to turn a business workflow into a web application, from modelling records in MySQL to building forms and server-side logic in PHP and Laravel. Alongside web development, I learned basic Java and used Flutter to prototype mobile apps.":
    "Saya mempelajari cara mengubah alur bisnis menjadi aplikasi web, mulai dari memodelkan data di MySQL hingga membangun form dan logika server dengan PHP dan Laravel. Selain pengembangan web, saya belajar dasar Java dan menggunakan Flutter untuk membuat prototipe aplikasi mobile.",
  "School project · Car Rental System": "Proyek sekolah · Sistem Rental Mobil",
  "A classmate and I built a Laravel application for managing bookings, vehicle availability and customer records. We connected a MySQL database to a Blade and Bootstrap interface so an administrator could track reservations and update a vehicle’s status in one place.":
    "Bersama seorang teman sekelas, saya membangun aplikasi Laravel untuk mengelola pemesanan, ketersediaan kendaraan, dan data pelanggan. Kami menghubungkan database MySQL ke antarmuka Blade dan Bootstrap agar admin bisa memantau reservasi dan memperbarui status kendaraan di satu tempat.",
  "View the school project on GitHub": "Lihat proyek sekolah di GitHub",
  // Games
  "Explore / Interactive worlds": "Jelajahi / Dunia interaktif",
  "Need a break?": "Butuh jeda?",
  "Play one.": "Main sebentar.",
  "Five small worlds · click to choose": "Lima dunia kecil · klik untuk memilih",
  "Pick a world.": "Pilih dunia.",
  "Back": "Kembali",
  "All worlds": "Semua dunia",
  "A quieter place to explore.": "Tempat yang lebih tenang untuk dijelajahi.",
  "Step away from the work for a moment. Explore a pond, a lake, an island, or a sky full of planets.":
    "Rehat sejenak dari pekerjaan. Jelajahi kolam, danau, pulau, atau langit penuh planet.",
  // Ask my backend
  "Ask my backend": "Tanya backend saya",
  "How I think about backend work.": "Cara saya berpikir tentang backend.",
  "Pick a question. The answers are written by me from systems I have built, not generated on the fly.":
    "Pilih sebuah pertanyaan. Jawabannya saya tulis sendiri berdasarkan sistem yang pernah saya bangun, bukan dibuat otomatis.",
  "gera@backend ~ answers": "gera@backend ~ jawaban",
  "Choose a question on the left to see how I reason about it.": "Pilih pertanyaan di sebelah kiri untuk melihat cara saya menalarnya.",
  "How do you make a retried request safe?": "Bagaimana membuat request yang di-retry tetap aman?",
  "Looking for side effects…": "Mencari efek samping…",
  "Choosing the idempotency boundary…": "Menentukan batas idempotensi…",
  "I give the operation a stable key, enforce it with a unique constraint, and do the write and its state change in one transaction. A retry then finds the existing result instead of applying the change twice.":
    "Saya memberi operasi sebuah key yang stabil, menjaganya dengan unique constraint, lalu menjalankan penulisan dan perubahan statusnya dalam satu transaksi. Saat di-retry, sistem menemukan hasil yang sudah ada, bukan menerapkan perubahan dua kali.",
  "Queue or database jobs?": "Pakai queue atau job di database?",
  "Weighing delivery against state…": "Menimbang pengiriman pesan dan state…",
  "Checking what must stay consistent…": "Memeriksa apa yang harus tetap konsisten…",
  "If the work needs durable state, merging, or must commit with my data, I start with database jobs claimed with SKIP LOCKED plus an outbox. I add a broker when fan-out or throughput needs it, not before.":
    "Jika pekerjaannya butuh state yang tahan lama, penggabungan, atau harus ter-commit bersama data saya, saya mulai dengan job di database yang diambil dengan SKIP LOCKED ditambah outbox. Broker baru saya tambahkan saat fan-out atau throughput memang membutuhkannya.",
  "How do you debug a production incident?": "Bagaimana men-debug insiden di production?",
  "Finding the request ID…": "Mencari request ID…",
  "Correlating logs, metrics, and queries…": "Menghubungkan log, metrik, dan query…",
  "Start from evidence: the request ID across service logs, then latency and error metrics around that time, then the slow or failing query. I fix the cause, add the signal that was missing, and write down what we learned.":
    "Mulai dari bukti: request ID di log setiap layanan, lalu metrik latensi dan error di sekitar waktu kejadian, kemudian query yang lambat atau gagal. Saya perbaiki penyebabnya, tambahkan sinyal yang sebelumnya tidak ada, dan catat pelajarannya.",
  "How do you design a service boundary?": "Bagaimana merancang batas antarlayanan?",
  "Asking who owns the rule…": "Menanyakan siapa pemilik aturannya…",
  "Separating policy from transactions…": "Memisahkan kebijakan dari transaksi…",
  "Each rule has one owner. The service that owns the data owns its writes; others ask through an API instead of reading its database. That keeps changes local and stops two copies of the truth from drifting.":
    "Setiap aturan punya satu pemilik. Layanan yang memiliki data juga memegang proses penulisannya; layanan lain meminta lewat API, bukan membaca database-nya langsung. Dengan begitu perubahan tetap terlokalisasi dan tidak ada dua versi kebenaran yang saling berbeda.",
  "What makes an API pleasant to integrate?": "Apa yang membuat API nyaman diintegrasikan?",
  "Thinking like the client…": "Berpikir dari sisi klien…",
  "Reviewing errors and contracts…": "Meninjau error dan kontrak…",
  "Predictable names, consistent error shapes with clear messages, pagination and filtering that behave the same everywhere, and documentation that is generated from the code so it never goes stale.":
    "Penamaan yang mudah ditebak, format error yang konsisten dengan pesan yang jelas, pagination dan filter yang berperilaku sama di semua endpoint, serta dokumentasi yang dihasilkan dari kode sehingga selalu terbaru.",
  "How do you keep payroll calculations correct?": "Bagaimana menjaga perhitungan payroll tetap benar?",
  "Listing every input to the run…": "Mendata setiap input perhitungan…",
  "Checking what can change mid-period…": "Memeriksa apa yang bisa berubah di tengah periode…",
  "I treat a payroll run as a snapshot: inputs are locked when the run starts, each component is calculated from that snapshot, and the result is stored with the rules that produced it. Re-running gives the same answer, and corrections become a new, traceable run.":
    "Saya memperlakukan setiap proses payroll sebagai snapshot: input dikunci saat proses dimulai, setiap komponen dihitung dari snapshot itu, dan hasilnya disimpan bersama aturan yang menghasilkannya. Menjalankan ulang memberi hasil yang sama, dan koreksi menjadi proses baru yang bisa ditelusuri.",
  "How do you stop two people taking the last item in stock?": "Bagaimana mencegah dua orang mengambil stok terakhir bersamaan?",
  "Finding the race…": "Mencari race condition…",
  "Moving the check into the database…": "Memindahkan pengecekan ke database…",
  "The stock check and the deduction happen in one statement or one locked transaction, never as a read in the app followed by a write. A constraint stops the count from going below zero, so the second request fails cleanly instead of overselling.":
    "Pengecekan dan pengurangan stok terjadi dalam satu statement atau satu transaksi yang terkunci, bukan dibaca di aplikasi lalu ditulis terpisah. Constraint mencegah jumlah stok di bawah nol, sehingga request kedua gagal dengan rapi alih-alih menjual melebihi stok.",
  "How do you design an approval workflow?": "Bagaimana merancang alur persetujuan?",
  "Mapping who can approve what…": "Memetakan siapa yang boleh menyetujui apa…",
  "Modelling states and transitions…": "Memodelkan status dan transisinya…",
  "I model it as a state machine with explicit transitions, so a request can only move forward through allowed steps. Every decision is recorded with who made it and when, and the approver is resolved from rules rather than hard-coded names.":
    "Saya memodelkannya sebagai state machine dengan transisi yang eksplisit, sehingga pengajuan hanya bisa bergerak melalui langkah yang diizinkan. Setiap keputusan dicatat beserta siapa yang membuatnya dan kapan, dan penyetuju ditentukan dari aturan, bukan dari nama yang ditulis langsung di kode.",
  "How do you handle recurring billing, like memberships?": "Bagaimana menangani tagihan berulang, seperti membership?",
  "Separating plans from charges…": "Memisahkan paket dari tagihan…",
  "Planning for failed payments…": "Menyiapkan skenario pembayaran gagal…",
  "Plans, subscriptions and charges are separate records. A scheduled job creates each charge once using an idempotency key, payment results update the subscription state, and failed payments follow a clear retry and grace-period path instead of silently expiring access.":
    "Paket, langganan, dan tagihan disimpan sebagai data terpisah. Scheduled job membuat setiap tagihan satu kali menggunakan idempotency key, hasil pembayaran memperbarui status langganan, dan pembayaran yang gagal mengikuti alur retry dan masa tenggang yang jelas, bukan langsung mematikan akses tanpa pemberitahuan.",
  "What do you add before a service goes to production?": "Apa yang Anda siapkan sebelum layanan masuk production?",
  "Thinking about the first incident…": "Membayangkan insiden pertama…",
  "Checking what we can see…": "Memeriksa apa saja yang bisa dipantau…",
  "Structured logs with a request ID, metrics for latency and errors, health checks, sensible timeouts, and a dashboard someone can read at 3 a.m. Then migrations that can roll forward safely, and a short note on how to operate it.":
    "Structured log dengan request ID, metrik latensi dan error, health check, timeout yang masuk akal, dan dashboard yang tetap mudah dibaca jam 3 pagi. Lalu migrasi yang aman dijalankan, dan catatan singkat cara mengoperasikannya.",
  "How do you handle a large export without timing out?": "Bagaimana menangani ekspor data besar tanpa timeout?",
  "Estimating the size…": "Memperkirakan ukurannya…",
  "Moving work out of the request…": "Memindahkan pekerjaan keluar dari request…",
  "The request only starts a job and returns an ID. A worker streams rows in batches, writes the file to storage, and reports progress, so the user can follow it, leave the page, and download the result when it is ready.":
    "Request hanya memulai sebuah job dan mengembalikan ID. Worker memproses data per batch, menulis file ke storage, dan melaporkan progres, sehingga pengguna bisa memantaunya, meninggalkan halaman, lalu mengunduh hasilnya saat sudah siap.",
  "Show fewer questions": "Tampilkan lebih sedikit",
  "Show 7 more questions": "Tampilkan 7 pertanyaan lainnya",
  "Thought for 2.1s": "Berpikir selama 2,1 dtk",
  // Closing + contact
  "Closing": "Penutup",
  "Have a system in mind? Let's talk.": "Punya sistem yang ingin dibangun? Mari bicara.",
  "Have a system in mind? Let's talk. Open the contact page": "Punya sistem yang ingin dibangun? Mari bicara. Buka halaman kontak",
  "Say": "Sapa",
  "Jakarta time": "Waktu Jakarta",
  "Write to": "Kirim email ke",
  "Or send a message": "Atau kirim pesan",
  "Let's connect": "Mari terhubung",
  "Let's make the complex feel clear.": "Mari buat yang rumit terasa jelas.",
  "Go backend engineer. Open to teams building reliable product systems.": "Go backend engineer. Terbuka untuk tim yang membangun sistem produk yang andal.",
  "Email me": "Kirim email",
  "Download CV": "Unduh CV",
  "A conversation starts here": "Percakapan dimulai di sini",
  "What are you building?": "Apa yang sedang Anda bangun?",
  "A role, a project, or a technical challenge. Tell me a little about it.": "Sebuah posisi, proyek, atau tantangan teknis. Ceritakan sedikit kepada saya.",
  "Name": "Nama",
  "Message": "Pesan",
  "Send message": "Kirim pesan",
  "Direct channels": "Kontak langsung",
  "Send Gera a message": "Kirim pesan ke Gera",
  "Your name": "Nama Anda",
  "you@company.com": "anda@perusahaan.com",
  "I'd like to talk about…": "Saya ingin membicarakan…",
  "GitHub (opens in a new tab)": "GitHub (terbuka di tab baru)",
  "LinkedIn (opens in a new tab)": "LinkedIn (terbuka di tab baru)",
  "Instagram (opens in a new tab)": "Instagram (terbuka di tab baru)",
  ...idCase,
};
