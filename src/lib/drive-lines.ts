/** Everyday Bandung Sundanese for the /drive game, each with an Indonesian subtitle. */
export type Line = { su: string; id: string };
export type Chat = Line & { who: string };

export const say = (su: string, id: string): Line => ({ su, id });

export const ARRIVE: Line[] = [
  say("Tos dugi! Mantap pisan, A!", "Sudah sampai! Mantap, Kak!"),
  say("Wilujeng sumping! Gancang pisan.", "Selamat datang! Cepat sekali."),
  say("Juara! Teu kalah ku ojol.", "Juara! Nggak kalah sama ojol."),
  say("Sip, nepi ogé. Hatur nuhun, A!", "Sip, sampai juga. Terima kasih, Kak!"),
  say("Asa ngapung, gancang pisan euy!", "Kayak terbang, cepat banget!"),
  say("Mantul, A! Moal kalah ku Bandros.", "Mantul, Kak! Nggak kalah sama Bandros."),
  say("Alhamdulillah, nepi bari salamet.", "Alhamdulillah, sampai dengan selamat."),
  say("Geuning apal jalan, A! Urang Bandung asli?", "Ternyata hafal jalan, Kak! Orang Bandung asli?"),
];
export const WALL: Line[] = [
  say("Aduh, nabrak témbok euy!", "Aduh, nabrak tembok!"),
  say("Eh eh eh, awas trotoar!", "Eh eh eh, awas trotoar!"),
  say("Duh, kumaha nyetirna, A?", "Duh, gimana nyetirnya, Kak?"),
  say("Waduh, éta tembok lain jalan, A!", "Waduh, itu tembok bukan jalan, Kak!"),
  say("Lalaunan atuh, ulah ngebut teuing!", "Pelan-pelan dong, jangan ngebut!"),
];
export const RED_LIGHT = say("Lampu beureum, A! Antosan heula. −20", "Lampu merah, Kak! Tunggu dulu. −20");
export const DEAD_END = say("Jalan buntu, A. Dipindahkeun ka jalan nu leres.", "Jalan buntu. Dipindah ke jalan yang benar.");
export const FLOOD = say("Banjir di kolong tol Cibaduyut! Lalaunan, A.", "Banjir di kolong tol Cibaduyut! Pelan-pelan, Kak.");
export const FLOOD_KOPO = say("Kopo Citarip caah deui! Macét pisan, A.", "Kopo Citarip banjir lagi! Macet parah, Kak.");
export const STOP_FIRST = say("Eureun heula, A, kakara turun.", "Berhenti dulu, Kak, baru turun.");
export const WALK_OFF = say("Turun heula, urang leumpang. Pencét F pikeun naék deui.", "Turun dulu, kita jalan kaki. Tekan F untuk naik lagi.");
export const WALK_ON = say("Hayu naék deui, A!", "Ayo naik lagi, Kak!");
export const WALK_FAR = say("Motorna di ditu, A. Deukeutan heula.", "Motornya di sana, Kak. Dekati dulu.");
export const FLOWER_BUY = say("Kembangna geulis pisan, kanggo saha yeuh? −10", "Bunganya cantik banget, buat siapa nih? −10");
export const FLOWER_FREE = say("Kanggo Aa mah gratis wé, kanggo kabogoh nya!", "Buat Kakak gratis deh, buat pacar ya!");
export const WALK_RIDE = say("Ieu trotoar, A! Lalaunan.", "Ini trotoar, Kak! Pelan-pelan.");
/** Pedestrians hit or brushed on the pavement. */
export const PROTEST: Chat[] = [
  { who: "Nu Leumpang", ...say("Héy! Trotoar mah keur leumpang, lain keur motor!", "Hei! Trotoar buat jalan kaki, bukan buat motor!") },
  { who: "Ibu-ibu", ...say("Astagfirullah! Suku abdi kageléng, A!", "Astagfirullah! Kaki saya kelindas, Kak!") },
  { who: "Mahasiswi", ...say("Ih, kumaha sih! Ieu jalur disabilitas!", "Ih, gimana sih! Ini jalur disabilitas!") },
  { who: "Aki-aki", ...say("Budak ngora jaman ayeuna, teu boga aturan!", "Anak muda zaman sekarang, nggak tahu aturan!") },
  { who: "Kang Satpam", ...say("Turun, A! Motor dilarang naék trotoar!", "Turun, Kak! Motor dilarang naik trotoar!") },
  { who: "Wisatawan", ...say("Aduh, hapé abdi murag gara-gara Aa!", "Aduh, HP saya jatuh gara-gara Kakak!") },
];
export const PHOTO = say("Cekrék! Kasép pisan, A.", "Cekrek! Keren banget, Kak.");
export const WAYPOINT = say("Siap, urang ka ditu!", "Siap, kita ke sana!");
export const SPAWNED = say("Jleg! Tos di dieu ayeuna.", "Jleg! Sekarang sudah di sini.");
export const WAYPOINT_DONE = say("Tos dugi ka tanda, A!", "Sudah sampai di tanda, Kak!");

export const MISSION_TEXT: Record<string, Line> = {
  "Jembatan Pasupati": say("Ngalangkung jembatan Pasupati", "Lewat jembatan Pasupati"),
  "Bandung Indah Plaza": say("Jalan-jalan ka BIP", "Jalan-jalan ke BIP"),
  "Istana BEC": say("Meser hapé di BEC", "Beli HP di BEC"),
  "Taman Film": say("Lalajo pilem di Taman Film", "Nonton film di Taman Film"),
  "Taman Pasopati": say("Poto di Taman Jomblo", "Foto di Taman Jomblo"),
  "Taman Gasibu": say("Lumpat isuk di Gasibu", "Lari pagi di Gasibu"),
  "Taman Monumen Perjuangan": say("Ningali Monumen Perjuangan", "Lihat Monumen Perjuangan"),
  "Taman Lansia": say("Reureuh di Taman Lansia", "Istirahat di Taman Lansia"),
  "Taman Maung Bandung": say("Poto jeung Maung Bandung", "Foto bareng patung Maung Bandung"),
  "Tugu PERSIB": say("Hirup Persib! Ka Tugu Persib", "Hidup Persib! Ke Tugu Persib"),
  "Hutan Kota Babakan Siliwangi": say("Néangan hawa seger di Baksil", "Cari udara segar di Babakan Siliwangi"),
  "Taman Lalu Lintas Ade Irma Suryani": say("Nganteur budak ka Taman Lalu Lintas", "Antar anak ke Taman Lalu Lintas"),
  "Taman Tegalega": say("Ulin ka Taman Tegallega", "Main ke Taman Tegallega"),
  "Kembang Dago": say("Meser kembang di Dago", "Beli bunga di Dago"),
  "Masjid Raya Bandung": say("Solat heula di Masjid Raya", "Salat dulu di Masjid Raya"),
  "Gedung Merdeka": say("Foto heula di Gedung Merdeka", "Foto dulu di Gedung Merdeka"),
  "JPO Asia Afrika": say("Ningali JPO Asia Afrika nu viral", "Lihat JPO Asia Afrika yang viral"),
  "Pasar Baru": say("Balanja heula ka Pasar Baru", "Belanja dulu ke Pasar Baru"),
  "Braga Permai": say("Tuang heula di Braga Permai", "Makan dulu di Braga Permai"),
  "Loket Stasiun Bandung": say("Jemput babaturan di Stasiun", "Jemput teman di Stasiun"),
  "Museum Wolff Schoemaker (Preanger)": say("Nganteurkeun tamu ka Preanger", "Antar tamu ke Preanger"),
  "Banceuy Prison Museum": say("Ulin ka Penjara Banceuy", "Main ke Penjara Banceuy"),
  "Alun-Alun Kota Bandung": say("Ulin heula ka Alun-alun", "Main dulu ke Alun-alun"),
  "Taman Balai Kota Bandung": say("Reureuh di Taman Balai Kota", "Istirahat di Taman Balai Kota"),
  "Gedung Sate": say("Foto heula di Gedung Sate", "Foto dulu di Gedung Sate"),
  Cibaduyut: say("Meser sapatu di Cibaduyut, A", "Beli sepatu di Cibaduyut, Kak"),
  Kopo: say("Jajan heula ka Kopo", "Jajan dulu ke Kopo"),
  "Taman Cikapayang": say("Foto di tulisan DAGO, Taman Cikapayang", "Foto di tulisan DAGO, Taman Cikapayang"),
  "Simpang Dago": say("Ngopi romantis di Dago jeung kabogoh", "Ngopi romantis di Dago sama pacar"),
};

export const CHATTER: Chat[] = [
  { who: "Kang Parkir", ...say("Kénca, kénca, teras… sip, A!", "Kiri, kiri, terus… sip, Kak!") },
  { who: "Tukang Cilok", ...say("Cilok, cilok! Haneut kénéh, A!", "Cilok! Masih hangat, Kak!") },
  { who: "Wisatawan", ...say("Ieu téh Braga nu sok aya di IG téa?", "Ini Braga yang suka ada di IG itu?") },
  { who: "Ibu-ibu", ...say("Euleuh, macét deui wé Asia Afrika.", "Aduh, macet lagi Asia Afrika.") },
  { who: "Cosplay Pocong", ...say("Foto heula, A? Saikhlasna wé.", "Foto dulu, Kak? Seikhlasnya saja.") },
  { who: "Driver Ojol", ...say("Punten, abdi nuju ngantosan orderan.", "Permisi, saya lagi nunggu orderan.") },
  { who: "Mahasiswa", ...say("Niatna ka kampus, kalah ka Braga.", "Niatnya ke kampus, malah sampai Braga.") },
  { who: "Mang Ojol", ...say("Peta nyebut lempeng, haté mah hayang mulang.", "Peta bilang lurus, hati pengin pulang.") },
  { who: "Tétéh", ...say("A, jas hujan téh lain hiasan jok.", "Kak, jas hujan itu bukan hiasan jok.") },
  { who: "Mang Ujang", ...say("Mun rék ngalamun, parkir heula, A.", "Kalau mau melamun, parkir dulu, Kak.") },
  { who: "Barudak Braga", ...say("Sakedap cenah, poto geus saratus.", "Katanya sebentar, fotonya sudah seratus.") },
  { who: "Mang Angkot", ...say("Korsi kosong hiji, nu naék sakulawarga.", "Kursi kosong satu, yang naik sekeluarga.") },
  { who: "Akang", ...say("Ti tadi ngurilingan kota, nu dipilarian parkiran.", "Dari tadi keliling kota, yang dicari parkiran.") },
  { who: "Supir Angkot", ...say("Kalapa! Kalapa! Kosong, kosong!", "Kalapa! Kalapa! Masih kosong!") },
  { who: "Aki-aki", ...say("Bandung mah baheula tiis, ayeuna mah hareudang.", "Bandung dulu dingin, sekarang gerah.") },
  { who: "Barudak", ...say("Ulah ngebut teuing, A, bisi ditewak pulisi!", "Jangan ngebut, Kak, nanti ditangkap polisi!") },
  { who: "Tukang Seblak", ...say("Seblak level lima, saha nu wani?", "Seblak level lima, siapa berani?") },
  { who: "Satpam", ...say("Mangga, A, parkir di dieu wé.", "Silakan, Kak, parkir di sini saja.") },
  { who: "Tukang Batagor", ...say("Batagor haneut, A! Raos pisan, sumpah.", "Batagor hangat, Kak! Enak banget, sumpah.") },
  { who: "Teteh", ...say("Duh, hujan deui. Bandung mah kitu.", "Duh, hujan lagi. Bandung memang begitu.") },
  { who: "Pengamen", ...say("Hiji lagu heula, A, kanggo nu ngadangukeun.", "Satu lagu dulu, Kak, buat yang mendengarkan.") },
  { who: "Wisatawan", ...say("Dimana JPO nu aya tulisan kutipan téa?", "Di mana JPO yang ada tulisan kutipannya?") },
  { who: "Kang Bandros", ...say("Hayu naék Bandros, ngurilingan kota!", "Ayo naik Bandros, keliling kota!") },
  { who: "Emang Bakso", ...say("Baso tahu, baso aci, sadayana aya!", "Bakso tahu, baso aci, semua ada!") },
  { who: "Teteh Kasir", ...say("Ka mana waé, A? Tos lami teu ka dieu.", "Ke mana saja, Kak? Sudah lama nggak ke sini.") },
  { who: "Kang Fotografer", ...say("Foto di Gedung Merdeka, sapuluh rébu tilu!", "Foto di Gedung Merdeka, sepuluh ribu tiga!") },
  { who: "Ibu Warung", ...say("Gorengan, A! Bala-bala, gehu, combro!", "Gorengan, Kak! Bakwan, tahu isi, combro!") },
  { who: "Budak SMA", ...say("Anjir, macét pisan. Telat sakola yeuh.", "Wah, macet banget. Telat sekolah nih.") },
  { who: "Pulisi", ...say("Helmna dianggo, A! Kudu tertib.", "Helmnya dipakai, Kak! Harus tertib.") },
  { who: "Nini", ...say("Sing salamet di jalan, Jang.", "Semoga selamat di jalan, Nak.") },
  { who: "Akang Barista", ...say("Kopi susu gula aren, A? Nu ieu mah juara.", "Kopi susu gula aren, Kak? Yang ini juara.") },
  { who: "Teteh Online Shop", ...say("Mangga, diskon kanggo nu kasép jeung geulis!", "Silakan, diskon buat yang ganteng dan cantik!") },
  { who: "Mang Ojeg", ...say("Ojég, A? Ka Dago lima belas rébu wé.", "Ojek, Kak? Ke Dago lima belas ribu aja.") },
  { who: "Budak Leutik", ...say("Mamah, hoyong cilor!", "Mama, mau cilor!") },
  { who: "Ibu-ibu", ...say("Sok atuh, mampir heula, aya surabi haneut.", "Ayo, mampir dulu, ada serabi hangat.") },
  { who: "Wisatawan Jakarta", ...say("Bandung téh tiis nya, beda jeung Jakarta.", "Bandung adem ya, beda sama Jakarta.") },
  { who: "Kang Parkir", ...say("Mundur, mundur… stop! Dua rébu, A.", "Mundur, mundur… stop! Dua ribu, Kak.") },
  { who: "Mahasiswi", ...say("Geus dahar can? Hayu ka Braga, aya nu anyar.", "Sudah makan belum? Ayo ke Braga, ada yang baru.") },
  { who: "Aki-aki", ...say("Baheula mah ieu jalan téh sepi, Jang.", "Dulu jalan ini sepi, Nak.") },
  { who: "Supir Angkot", ...say("Caheum! Ledeng! Hayu, A, masih lega.", "Cicaheum! Ledeng! Ayo, Kak, masih lega.") },
  { who: "Tukang Tahu", ...say("Tahu Sumedang, haneut kénéh, meuni gurih!", "Tahu Sumedang, masih hangat, gurih banget!") },
  { who: "Barudak Nongkrong", ...say("Wih, motorna kasép pisan, A!", "Wih, motornya keren banget, Kak!") },
  { who: "Teteh", ...say("Ih, macét deui. Kapan atuh lancarna?", "Ih, macet lagi. Kapan lancarnya?") },
  { who: "Pulisi", ...say("Lampu beureum téh eureun, lain ngagas!", "Lampu merah itu berhenti, bukan ngegas!") },
  { who: "Tukang Kupat Tahu", ...say("Kupat tahu, A! Bumbuna kacang asli.", "Kupat tahu, Kak! Bumbunya kacang asli.") },
  { who: "Cosplay Kuntilanak", ...say("Hihihi… foto heula atuh, A, mumpung peuting.", "Hihihi… foto dulu dong, Kak, mumpung malam.") },
  { who: "Wisatawan", ...say("Punten, Gedung Merdeka teh palih mana?", "Permisi, Gedung Merdeka sebelah mana?") },
  { who: "Kang Satpam", ...say("Wilujeng sonten, A. Ati-ati di jalan.", "Selamat sore, Kak. Hati-hati di jalan.") },
  { who: "Ibu Warung", ...say("Lotek atanapi karédok, A? Sami raosna.", "Lotek atau karedok, Kak? Sama enaknya.") },
  { who: "Budak SMP", ...say("Hayu ah ka Alun-alun, ulin dina rumput.", "Ayo ke Alun-alun, main di rumput.") },
  { who: "Pengamen Angklung", ...say("Angklung, A! Kabudayaan urang Sunda.", "Angklung, Kak! Budaya orang Sunda.") },
  { who: "Emang Cuanki", ...say("Cuanki, cuanki! Kuahna meni seger.", "Cuanki! Kuahnya segar banget.") },
  { who: "Teteh Ojol", ...say("Punten, A, orderan abdi telat yeuh.", "Permisi, Kak, orderan saya telat nih.") },
  { who: "Bapak-bapak", ...say("Persib menang deui, A! Maén Bandung!", "Persib menang lagi, Kak! Main Bandung!") },
  { who: "Tukang Kembang", ...say("Mangga kembangna, A! Mawar seger kanggo nu dipikacinta.", "Silakan bunganya, Kak! Mawar segar buat yang tersayang.") },
  { who: "Ojol di Kopo", ...say("Ari hujan mah Kopo pasti caah, sabar wé.", "Kalau hujan Kopo pasti banjir, sabar aja.") },
  { who: "Akang di Tegallega", ...say("Ti halte Tegallega mah tinggal naék Metro Jabar Trans.", "Dari halte Tegallega tinggal naik Metro Jabar Trans.") },
  { who: "Tukang Sapatu", ...say("Sapatu Cibaduyut, A! Kulit asli, harga miring.", "Sepatu Cibaduyut, Kak! Kulit asli, harga miring.") },
  { who: "Warga Cibaduyut", ...say("Ati-ati, A, kolong tol sok banjir mun hujan.", "Hati-hati, Kak, kolong tol suka banjir kalau hujan.") },
  { who: "Akang Kopo", ...say("Kopo mah macét wé unggal poé, sabar nya.", "Kopo memang macet tiap hari, sabar ya.") },
  { who: "Pasangan di Dago", ...say("Dago peuting mah romantis pisan, nya, Yang?", "Dago malam romantis banget ya, Yang?") },
  { who: "Mahasiswa ITB", ...say("Hayu ngopi di Dago, bari ngobrolkeun skripsi.", "Ayo ngopi di Dago, sambil ngobrolin skripsi.") },
  { who: "Turis Asing", ...say("Hatur nuhun! Bandung is so beautiful!", "Terima kasih! Bandung indah sekali!") },
];

/** What the other road user says after a crash, by vehicle kind. */
export const CRASH_LINES: Record<string, Chat[]> = {
  angkot: [
    { who: "Supir Angkot", ...say("Héy, A! Angkot abdi keur néangan sétoran!", "Hei, Kak! Angkot saya lagi cari setoran!") },
    { who: "Supir Angkot", ...say("Kumaha ieu, lampu abdi peupeus!", "Gimana ini, lampu saya pecah!") },
  ],
  bike: [
    { who: "Driver Ojol", ...say("Aduh, A! Pesenan seblak abdi tumpah!", "Aduh, Kak! Pesanan seblak saya tumpah!") },
    { who: "Akang Motor", ...say("Ati-ati atuh! Spion abdi bengkung.", "Hati-hati dong! Spion saya bengkok.") },
  ],
  hatch: [
    { who: "Nu Gaduh Mobil", ...say("Euleuh-euleuh, mobil anyar ieu téh, A!", "Ya ampun, ini mobil baru, Kak!") },
    { who: "Nu Gaduh Mobil", ...say("Kumaha ieu, Jang? Bemper abdi soek.", "Gimana ini, Dik? Bemper saya rusak.") },
  ],
  mpv: [
    { who: "Supir Kantor", ...say("Ieu mobil kantor, abdi bisa diomélan bos!", "Ini mobil kantor, saya bisa dimarahi bos!") },
    { who: "Bapak-bapak", ...say("Aya-aya waé! Barudak abdi saréh di tukang.", "Ada-ada saja! Anak saya tidur di belakang.") },
  ],
  truck: [
    { who: "Supir Treuk", ...say("Muatan sayur ka Pasar Baru bisa telat, A!", "Muatan sayur ke Pasar Baru bisa telat, Kak!") },
  ],
  brt: [
    { who: "Supir Bus", ...say("Punten, ieu jalur bus! Panumpang abdi reuwas.", "Permisi, ini jalur bus! Penumpang saya kaget.") },
  ],
  persib: [
    { who: "Supir Bus Persib", ...say("Awas A, pamaén rék tanding ieu téh!", "Awas Kak, pemain mau tanding ini!") },
  ],
  bandros: [
    { who: "Kang Bandros", ...say("Wisatawan abdi reuwas, A! Isin ka sémah.", "Wisatawan saya kaget, Kak! Malu sama tamu.") },
  ],
};

export type CrashOption = Line & { cost: number; reply: Line; gamble?: boolean };
export const CRASH_OPTIONS: CrashOption[] = [
  { ...say("Punten pisan, abdi nu lepat.", "Maaf banget, saya yang salah."), cost: 10, reply: say("Muhun, sing ati-ati wé nya.", "Iya, hati-hati saja ya.") },
  { ...say("Hayu, ku abdi digentos.", "Ayo, saya ganti rugi."), cost: 30, reply: say("Hatur nuhun, jujur pisan, A.", "Terima kasih, jujur sekali, Kak.") },
  { ...say("Kabur ah, gas pol!", "Kabur ah, tancap gas!"), cost: 0, gamble: true, reply: say("Héy! Ulah kabur siah!", "Hei! Jangan kabur kamu!") },
];
export const ESCAPED = say("Lolos! Untung teu katéwak.", "Lolos! Untung nggak ketangkap.");
export const CAUGHT = say("Katéwak warga! −80", "Ketangkap warga! −80");
