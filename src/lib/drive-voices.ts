import type { Chat, Line } from "./drive-lines";

/**
 * Real speech by native Sundanese speakers: SLR44, "High quality TTS data for Sundanese", recorded by Google
 * with Universitas Pendidikan Indonesia (CC BY-SA 4.0, https://www.openslr.org/44/). The speakers read set
 * sentences, so these lines are written around what they actually say. Lines without a recording stay as text.
 */
export type Spoken = Line & { who: string; file: string; where?: "hujan" | "hantu" };
export const SPOKEN: Spoken[] = [
  { file: "slr-01", who: "Akang", su: "Loba rumaja ulin ka Gedung Saté.", id: "Banyak remaja main ke Gedung Sate." },
  { file: "slr-02", who: "Bapa", su: "Mol jugjleg di Bandung.", id: "Mal berjejer di Bandung." },
  { file: "slr-03", who: "Aki-aki", su: "Ki Sunda aya di Bandung.", id: "Ki Sunda ada di Bandung." },
  { file: "slr-04", who: "Mang Ujang", su: "Ayeuna keur usum hujan.", id: "Sekarang lagi musim hujan.", where: "hujan" },
  { file: "slr-05", who: "T\u00e9t\u00e9h", su: "Ayeuna keur usum hujan, nya.", id: "Sekarang lagi musim hujan, ya.", where: "hujan" },
  { file: "slr-06", who: "Ibu Warung", su: "Cai nyakclak tina genténg.", id: "Air menetes dari genteng.", where: "hujan" },
  { file: "slr-07", who: "Akang", su: "Loba rumaja ulin ka Curug Dago.", id: "Banyak remaja main ke Curug Dago." },
  { file: "slr-08", who: "Kang Parkir", su: "Loba rumaja ulin ka Stasiun Bandung.", id: "Banyak remaja main ke Stasiun Bandung." },
  { file: "slr-09", who: "Bapa", su: "Loba rumaja ulin ka Masjid Raya Bandung.", id: "Banyak remaja main ke Masjid Raya Bandung." },
  { file: "slr-10", who: "Akang", su: "Loba rumaja ulin ka Museum Géologi Bandung.", id: "Banyak remaja main ke Museum Geologi Bandung." },
  { file: "slr-11", who: "Tukang Buku", su: "Loba rumaja ulin ka Pasar Buku Palasari.", id: "Banyak remaja main ke Pasar Buku Palasari." },
  { file: "slr-12", who: "Babaturan", su: "Kang Bud sumping deui!", id: "Kang Bud datang lagi!" },
  { file: "slr-13", who: "Driver Ojol", su: "Kalahkah paéh hapé ieu!", id: "Malah mati HP ini!" },
  { file: "slr-14", who: "Supir Angkot", su: "Angkutan kota umumna disebat angkot.", id: "Angkutan kota umumnya disebut angkot." },
  { file: "slr-15", who: "Mang Ujang", su: "Kadé, bisi aya cakcak bodas.", id: "Awas, nanti ada cicak putih." },
  { file: "slr-16", who: "Aki-aki", su: "Hésé hayang jadi jalma jujur téh.", id: "Susah mau jadi orang jujur itu." },
  { file: "slr-17", who: "Mahasiswa", su: "Maklum, generasi kagok téa.", id: "Maklum, generasi nanggung." },
  { file: "slr-18", who: "Wisatawan", su: "Si Bapa mah sok ngareureuwas!", id: "Si Bapak suka ngagetin!", where: "hantu" },
  { file: "slr-19", who: "Cosplay Pocong", su: "Kaén kapan bodas nu nutup jasad teu soéh.", id: "Kain kafan putih penutup jasad itu tidak sobek.", where: "hantu" },
  { file: "slr-20", who: "Cosplay Pocong", su: "Kawit mah ti Cianjur abdi téh.", id: "Asalnya sih dari Cianjur, saya ini.", where: "hantu" },
  { file: "slr-21", who: "Wisatawan", su: "Rarayna bodas jiga kapas.", id: "Wajahnya putih seperti kapas.", where: "hantu" },
  { file: "slr-22", who: "Wisatawan", su: "Rambutna panjang ngarumbay.", id: "Rambutnya panjang terurai.", where: "hantu" },
  { file: "slr-23", who: "Bapa", su: "Padahal simkuring teu pernah nempo.", id: "Padahal saya tidak pernah lihat.", where: "hantu" },
  { file: "slr-24", who: "Ibu-ibu", su: "Budak cicing bari nginghak.", id: "Anaknya diam sambil terisak.", where: "hantu" },
  { file: "slr-25", who: "Kang Fotografer", su: "Ka mana-mana ari nyandak kaméra.", id: "Ke mana-mana kalau bawa kamera." },
  { file: "slr-26", who: "T\u00e9t\u00e9h", su: "Sakeudeung-sakeudeung apdét status, jiga nu euweuh gawé.", id: "Sebentar-sebentar update status, kayak nggak ada kerjaan." },
  { file: "slr-27", who: "T\u00e9t\u00e9h", su: "Sampurasun, Kang!", id: "Permisi, Kang!" },
  { file: "slr-28", who: "MC Alun-alun", su: "Sampurasun sadaya hadirin anu dongkap dina pagelaran ieu.", id: "Salam untuk semua hadirin yang datang di pagelaran ini." },
  { file: "slr-29", who: "Bobotoh", su: "Bobotoh pada senang ninggali Persib menang.", id: "Bobotoh pada senang lihat Persib menang." },
  { file: "slr-30", who: "Bobotoh", su: "Puguh waé réa nu bingah ninggali Persib menang.", id: "Tentu saja banyak yang senang lihat Persib menang." },
  { file: "slr-31", who: "Akang", su: "Saderek abdi janten bobotoh Persib.", id: "Saudara saya jadi bobotoh Persib." },
  { file: "slr-32", who: "Warta Bandung", su: "Suhu di Bandung ayeuna sapuluh darajat Celcius.", id: "Suhu di Bandung sekarang sepuluh derajat Celsius." },
  { file: "slr-33", who: "Ibu Warung", su: "Néng Ani nuju nuang capcay.", id: "Neng Ani lagi makan capcay." },
  { file: "slr-34", who: "Pengamen", su: "Rini sok rikwés lagu Sunda.", id: "Rini suka request lagu Sunda." },
  { file: "slr-35", who: "Ibu-ibu", su: "Loba budak leutik nu resep hayam Mék Dénels.", id: "Banyak anak kecil suka ayam McD." },
  { file: "slr-36", who: "T\u00e9t\u00e9h", su: "Ieu topi dipaké ka mana-mana.", id: "Topi ini dipakai ke mana-mana." },
  { file: "slr-37", who: "Ibu-ibu", su: "Bécak loba kénéh dipanggihan di kota ieu.", id: "Becak masih banyak ditemui di kota ini." },
  { file: "slr-38", who: "Ibu Warung", su: "Sopwan keur ngopi di warung hareup.", id: "Sopwan lagi ngopi di warung depan." },
  { file: "slr-39", who: "Tukang Seblak", su: "Urang mah teu afdol lamun dahar teu maké sambel.", id: "Kami nggak afdal kalau makan tanpa sambal." },
  { file: "slr-40", who: "Tukang Sat\u00e9", su: "Tungguan nepi ka asak.", id: "Tunggu sampai matang." },
  { file: "slr-41", who: "Kang Fotografer", su: "Seueur nu milarian gambar Braga di internét.", id: "Banyak yang cari gambar Braga di internet." },
  { file: "slr-42", who: "Ibu-ibu", su: "Pak Mahfud kantos dongkap ka Bandung.", id: "Pak Mahfud pernah datang ke Bandung." },
  { file: "slr-43", who: "arrive", su: "Alhamdulillah, parantos réngsé acarana.", id: "Alhamdulillah, acaranya sudah selesai." },
  { file: "slr-44", who: "arrive", su: "Hatur nuhun ka sadaya anu dongkap.", id: "Terima kasih untuk semua yang datang." },
  { file: "slr-45", who: "crash", su: "Hanjakal manéhna téh teu nyakola pisan.", id: "Sayang, dia itu kurang terpelajar sekali." },
  { file: "slr-46", who: "crash", su: "Kumaha Ceuk nu sanés waé, abdi mah.", id: "Terserah kata yang lain saja, saya sih." },
  { file: "slr-47", who: "crash", su: "Bapa, silaing mah teu éra ku umur!", id: "Bapak ini, nggak malu sama umur!" },
  { file: "slr-48", who: "crash", su: "Mang Dinar asa ditonjok congcot!", id: "Mang Dinar serasa ditonjok tumpeng!" },
  { file: "slr-49", who: "crash", su: "Itung deui anggaran téh, bisi over bajét.", id: "Hitung lagi anggarannya, nanti kelebihan biaya." },
  { file: "slr-50", who: "ped", su: "Kuring lumpat sakeuteur keubek!", id: "Aku lari tunggang langgang!" },
  { file: "slr-51", who: "ped", su: "Manéhna baeud sarta ngabalieur.", id: "Dia cemberut lalu memalingkan muka." },
  { file: "slr-52", who: "ped", su: "Barudak caricing sanggeus dicarékan.", id: "Anak-anak diam setelah dimarahi." },
  { file: "slr-53", who: "reply", su: "Upami lepat, kedah diléréskeun.", id: "Kalau salah, harus diperbaiki." },
  { file: "slr-54", who: "Tukang Lauk", su: "Antepkeun laukna nepi ka tuus jeung garing.", id: "Biarkan ikannya sampai tiris dan kering." },
];
/** Subtitle text to recording. */
export const voiceFiles = new Map(SPOKEN.map(s => [s.su, s.file]));
const ROLES = new Set(["arrive", "crash", "ped", "reply"]);
/** What people say around town; `where` ties a line to rain or to the ghost cosplayers. */
export const SPOKEN_CHATTER: (Chat & { where?: Spoken["where"] })[] = SPOKEN.filter(s => !ROLES.has(s.who));
export const spokenFor = (role: "arrive" | "crash" | "ped" | "reply"): Line[] => SPOKEN.filter(s => s.who === role).map(({ su, id }) => ({ su, id }));
