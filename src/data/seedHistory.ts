import type { HistoryItem } from '../types/dictionary';

export const SEED_HISTORY: HistoryItem[] = [
  {
    tu: '静か',
    savedAt: 1733800000000,
    data: {
      loai_dau_vao: 'word',
      tu_tieng_nhat: '静か',
      cach_doc: 'しずか',
      romaji: 'shizuka',
      am_han_viet: 'TĨNH',
      tu_loai: 'Tính từ đuôi な (ナ形容詞)',
      nhom_tu: 'Tính từ な',
      cap_do_jlpt: 'N5',
      nghia_tieng_viet: 'Yên tĩnh, tĩnh lặng, thanh bình',
      ghi_chu_hoc_tap:
        'Khi bổ nghĩa trực tiếp cho danh từ phải thêm な (ví dụ: 静かな部屋 — căn phòng yên tĩnh). Dạng phó từ đổi thành 静かに (một cách yên lặng).',
      chia_the: [
        { ten_the: 'Hiện tại khẳng định', dang_chia: '静かだ / 静かです', cach_doc: 'しずかだ / しずかです', y_nghia: 'Yên tĩnh' },
        { ten_the: 'Hiện tại phủ định', dang_chia: '静かじゃない / 静かではありません', cach_doc: 'しずかじゃない / しずかではありません', y_nghia: 'Không yên tĩnh' },
        { ten_the: 'Quá khứ khẳng định', dang_chia: '静かだった / 静かでした', cach_doc: 'しずかだった / しずかでした', y_nghia: 'Đã yên tĩnh' },
        { ten_the: 'Quá khứ phủ định', dang_chia: '静かじゃなかった', cach_doc: 'しずかじゃなかった', y_nghia: 'Đã không yên tĩnh' },
        { ten_the: 'Thể nối (て/で)', dang_chia: '静かで', cach_doc: 'しずかで', y_nghia: 'Yên tĩnh và...' },
        { ten_the: 'Bổ nghĩa danh từ', dang_chia: '静かな + N', cach_doc: 'しずかな + N', y_nghia: 'N yên tĩnh' },
        { ten_the: 'Dạng phó từ', dang_chia: '静かに', cach_doc: 'しずかに', y_nghia: 'Một cách yên lặng' },
      ],
      giai_thich: [
        {
          giai_thich_tieng_nhat: '大きい音や声がなくて、落ち着いている様子です。',
          phien_am_hiragana: 'おおきい おと や こえ が なくて、おちついている ようす です。',
          giai_thich_tieng_viet: 'Trạng thái không có tiếng ồn hay giọng nói lớn, mang lại cảm giác lắng đọng.',
          danh_sach_tat_ca_tu_vung: [
            { tu_vung: '音', cach_doc: 'おと', y_nghia: 'Âm thanh, tiếng động' },
            { tu_vung: '声', cach_doc: 'こえ', y_nghia: 'Giọng nói' },
            { tu_vung: '落ち着く', cach_doc: 'おちつく', y_nghia: 'Bình tĩnh, lắng dịu' },
            { tu_vung: '様子', cach_doc: 'ようす', y_nghia: 'Trạng thái, dáng vẻ' },
          ],
        },
      ],
      vi_du: [
        {
          vi_du_tieng_nhat: 'この公園はとても静かです。',
          phien_am_hiragana: 'この こうえん は とても しずか です。',
          vi_du_tieng_viet: 'Công viên này rất yên tĩnh.',
        },
        {
          vi_du_tieng_nhat: '図書館では静かにしてください。',
          phien_am_hiragana: 'としょかん では しずかに してください。',
          vi_du_tieng_viet: 'Xin hãy giữ yên lặng trong thư viện.',
        },
      ],
    },
  },
  {
    tu: '勉強',
    savedAt: 1733800060000,
    data: {
      loai_dau_vao: 'word',
      tu_tieng_nhat: '勉強',
      cach_doc: 'べんきょう',
      romaji: 'benkyou',
      am_han_viet: 'MIỄN CƯỠNG (Học tập)',
      tu_loai: 'Danh từ · Động từ nhóm III (する)',
      nhom_tu: 'Nhóm III (する)',
      cap_do_jlpt: 'N5',
      nghia_tieng_viet: 'Học tập, nghiên cứu',
      ghi_chu_hoc_tap:
        'Là danh từ có thể gắn する để tạo thành động từ nhóm III (勉強する — học tập). Thường đi cùng trợ từ を (日本語を勉強する).',
      chia_the: [
        { ten_the: 'Thể từ điển (辞書形)', dang_chia: '勉強する', cach_doc: 'べんきょうする', y_nghia: 'Học' },
        { ten_the: 'Thể lịch sự (ます形)', dang_chia: '勉強します', cach_doc: 'べんきょうします', y_nghia: 'Học (lịch sự)' },
        { ten_the: 'Thể て (て形)', dang_chia: '勉強して', cach_doc: 'べんきょうして', y_nghia: 'Học rồi / đang học' },
        { ten_the: 'Thể phủ định (ない形)', dang_chia: '勉強しない', cach_doc: 'べんきょうしない', y_nghia: 'Không học' },
        { ten_the: 'Thể quá khứ (た形)', dang_chia: '勉強した', cach_doc: 'べんきょうした', y_nghia: 'Đã học' },
        { ten_the: 'Thể khả năng (可能形)', dang_chia: '勉強できる', cach_doc: 'べんきょうできる', y_nghia: 'Có thể học' },
        { ten_the: 'Thể ý chí (意向形)', dang_chia: '勉強しよう', cach_doc: 'べんきょうしよう', y_nghia: 'Hãy cùng học' },
        { ten_the: 'Thể điều kiện (ば形)', dang_chia: '勉強すれば', cach_doc: 'べんきょうすれば', y_nghia: 'Nếu học' },
      ],
      giai_thich: [
        {
          giai_thich_tieng_nhat: '新しい知識や技術を覚えることです。',
          phien_am_hiragana: 'あたらしい ちしき や ぎじゅつ を おぼえる こと です。',
          giai_thich_tieng_viet: 'Là việc tiếp thu, ghi nhớ kiến thức hoặc kỹ năng mới.',
          danh_sach_tat_ca_tu_vung: [
            { tu_vung: '知識', cach_doc: 'ちしき', y_nghia: 'Kiến thức' },
            { tu_vung: '技術', cach_doc: 'ぎじゅつ', y_nghia: 'Kỹ thuật, kỹ năng' },
            { tu_vung: '覚える', cach_doc: 'おぼえる', y_nghia: 'Ghi nhớ, học thuộc' },
          ],
        },
      ],
      vi_du: [
        {
          vi_du_tieng_nhat: '図書館で漢字を勉強します。',
          phien_am_hiragana: 'としょかん で かんじ を べんきょう します。',
          vi_du_tieng_viet: 'Tôi học chữ Kanji ở thư viện.',
        },
      ],
    },
  },
  {
    tu: '図書館で日本語を勉強しています',
    savedAt: 1733800120000,
    data: {
      loai_dau_vao: 'sentence',
      tu_tieng_nhat: '図書館で日本語を勉強しています',
      cach_doc: 'としょかん で にほんご を べんきょう しています',
      romaji: 'toshokan de nihongo o benkyou shite imasu',
      am_han_viet: 'ĐỒ THƯ QUÁN · NHẬT BẢN NGỮ · MIỄN CƯỠNG',
      tu_loai: 'Câu trần thuật lịch sự (thể tiếp diễn)',
      nhom_tu: 'Phân tích câu',
      cap_do_jlpt: 'N5',
      nghia_tieng_viet: 'Tôi đang học tiếng Nhật ở thư viện.',
      ghi_chu_hoc_tap:
        'Chủ ngữ 「私は」 thường được lược bỏ trong giao tiếp tự nhiên khi ngữ cảnh đã rõ ràng. Mẫu 「〜ています」 diễn tả hành động đang diễn ra tại thời điểm nói hoặc thói quen lặp lại.',
      tach_tu_vung: [
        {
          tu_vung: '図書館',
          dang_tu_dien: '図書館',
          cach_doc: 'としょかん',
          tu_loai: 'Danh từ',
          y_nghia: 'Thư viện',
          vai_tro: 'Địa điểm xảy ra hành động',
        },
        {
          tu_vung: 'で',
          dang_tu_dien: 'で',
          cach_doc: 'で',
          tu_loai: 'Trợ từ',
          y_nghia: 'Ở, tại (nơi diễn ra hành động)',
          vai_tro: 'Đánh dấu địa điểm hành động',
        },
        {
          tu_vung: '日本語',
          dang_tu_dien: '日本語',
          cach_doc: 'にほんご',
          tu_loai: 'Danh từ',
          y_nghia: 'Tiếng Nhật',
          vai_tro: 'Tân ngữ trực tiếp',
        },
        {
          tu_vung: 'を',
          dang_tu_dien: 'を',
          cach_doc: 'を',
          tu_loai: 'Trợ từ',
          y_nghia: 'Đánh dấu đối tượng của hành động',
          vai_tro: 'Nối tân ngữ với động từ',
        },
        {
          tu_vung: '勉強しています',
          dang_tu_dien: '勉強する',
          cach_doc: 'べんきょうしています',
          tu_loai: 'Động từ nhóm III (thể ています)',
          y_nghia: 'Đang học tập',
          vai_tro: 'Vị ngữ chính (hiện tại tiếp diễn, lịch sự)',
        },
      ],
      cum_tu_luyen_viet: [
        { cum_tu: '図書館', cach_doc: 'としょかん', y_nghia: 'Thư viện' },
        { cum_tu: '日本語', cach_doc: 'にほんご', y_nghia: 'Tiếng Nhật' },
        { cum_tu: '勉強', cach_doc: 'べんきょう', y_nghia: 'Học tập' },
      ],
      ngu_phap: [
        {
          cau_truc: 'Địa điểm + で + Động từ',
          cap_do: 'N5',
          y_nghia: 'Làm hành động gì đó tại một địa điểm',
          giai_thich:
            'Trợ từ で đứng sau danh từ chỉ nơi chốn để chỉ địa điểm diễn ra một hành động chủ động (khác với に chỉ nơi tồn tại của sự vật/người).',
          vi_du: 'カフェでコーヒーを飲みます。(Tôi uống cà phê ở quán cà phê.)',
        },
        {
          cau_truc: 'Danh từ + を + Tha động từ',
          cap_do: 'N5',
          y_nghia: 'Tác động lên đối tượng (tân ngữ)',
          giai_thich:
            'Trợ từ を (đọc là "o") đứng sau danh từ chỉ đối tượng chịu tác động trực tiếp của hành động 「勉強する」.',
          vi_du: '毎日ニュースを読みます。(Tôi đọc tin tức mỗi ngày.)',
        },
        {
          cau_truc: 'V-て + います',
          cap_do: 'N5',
          y_nghia: 'Đang làm... (hiện tại tiếp diễn / thói quen)',
          giai_thich:
            'Động từ chia sang thể て rồi kết hợp với います (lịch sự của いる) để diễn tả hành động đang diễn ra ngay lúc nói hoặc một việc được duy trì đều đặn.',
          vi_du: '今、音楽を聞いています。(Bây giờ tôi đang nghe nhạc.)',
        },
      ],
      giai_thich: [
        {
          giai_thich_tieng_nhat: '今、本がたくさんある場所で、日本の言葉を学んでいます。',
          phien_am_hiragana: 'いま、ほん が たくさん ある ばしょ で、にほん の ことば を まなんでいます。',
          giai_thich_tieng_viet: 'Bây giờ, tôi đang học ngôn ngữ của Nhật Bản tại nơi có rất nhiều sách.',
          danh_sach_tat_ca_tu_vung: [
            { tu_vung: '図書館', cach_doc: 'としょかん', y_nghia: 'Thư viện' },
            { tu_vung: '日本語', cach_doc: 'にほんご', y_nghia: 'Tiếng Nhật' },
            { tu_vung: '勉強する', cach_doc: 'べんきょうする', y_nghia: 'Học tập' },
          ],
        },
      ],
      vi_du: [
        {
          vi_du_tieng_nhat: '毎日、部屋で日本語を勉強しています。',
          phien_am_hiragana: 'まいにち、へや で にほんご を べんきょう しています。',
          vi_du_tieng_viet: 'Mỗi ngày tôi đều học tiếng Nhật ở trong phòng.',
        },
      ],
      qua_trinh_suy_luan:
        '**Nhận diện đầu vào**: Chuỗi 「図書館で日本語を勉強しています」 là một câu tiếng Nhật hoàn chỉnh có cấu trúc Địa điểm + で + Tân ngữ + を + Động từ thể tiếp diễn.\n\n**Phân tích ngữ pháp & từ loại**: Trợ từ 「で」 đánh dấu địa điểm diễn ra hành động (図書館), trợ từ 「を」 nối tân ngữ (日本語) với động từ nhóm III 「勉強する」 đang chia ở thể 「〜ています」 diễn tả hành động đang diễn ra.\n\n**Chọn cụm từ luyện viết Kanji**: Lược bỏ trợ từ 「で」, 「を」 và phần đuôi 「しています」, tách câu thành 3 cụm từ Kanji trọng tâm là 「図書館」, 「日本語」 và 「勉強」 để người học luyện nét từng phần rõ ràng.',
      thoi_gian_suy_luan_ms: 2800,
    },
  },
  {
    tu: '食べる',
    savedAt: 1733800180000,
    isFavorite: true,
    tag: 'JLPT',
    data: {
      loai_dau_vao: 'word',
      tu_tieng_nhat: '食べる',
      cach_doc: 'たべる',
      romaji: 'taberu',
      am_han_viet: 'THỰC',
      tu_loai: 'Động từ nhóm II (Ichidan / 一段) · Tha động từ',
      nhom_tu: 'Nhóm II (一段)',
      cap_do_jlpt: 'N5',
      nghia_tieng_viet: 'Ăn',
      ghi_chu_hoc_tap:
        'Động từ nhóm II kết thúc bằng đuôi -える (べ + る). Khi chia thể chỉ cần bỏ る và gắn đuôi tương ứng (食べます, 食べて, 食べない, 食べた).',
      chia_the: [
        { ten_the: 'Thể từ điển (辞書形)', dang_chia: '食べる', cach_doc: 'たべる', y_nghia: 'Ăn (thể thường)' },
        { ten_the: 'Thể lịch sự (ます形)', dang_chia: '食べます', cach_doc: 'たべます', y_nghia: 'Ăn (lịch sự)' },
        { ten_the: 'Thể て (て形)', dang_chia: '食べて', cach_doc: 'たべて', y_nghia: 'Ăn rồi / hãy ăn' },
        { ten_the: 'Thể phủ định (ない形)', dang_chia: '食べない', cach_doc: 'たべない', y_nghia: 'Không ăn' },
        { ten_the: 'Thể quá khứ (た形)', dang_chia: '食べた', cach_doc: 'たべた', y_nghia: 'Đã ăn' },
        { ten_the: 'Thể khả năng (可能形)', dang_chia: '食べられる', cach_doc: 'たべられる', y_nghia: 'Có thể ăn' },
        { ten_the: 'Thể ý chí (意向形)', dang_chia: '食べよう', cach_doc: 'たべよう', y_nghia: 'Hãy cùng ăn / định ăn' },
        { ten_the: 'Thể điều kiện (ば形)', dang_chia: '食べれば', cach_doc: 'たべれば', y_nghia: 'Nếu ăn' },
        { ten_the: 'Thể bị động (受身形)', dang_chia: '食べられる', cach_doc: 'たべられる', y_nghia: 'Bị ăn mất' },
        { ten_the: 'Thể sai khiến (使役形)', dang_chia: '食べさせる', cach_doc: 'たべさせる', y_nghia: 'Cho ăn / bắt ăn' },
      ],
      muc_do_lich_su: [
        {
          muc_do: 'Thân mật (タメ口)',
          cau_tieng_nhat: 'もうお昼食べた？',
          cach_doc: 'もう おひる たべた？',
          tinh_huong: 'Nói với bạn bè, người thân hoặc đồng nghiệp thân thiết.',
        },
        {
          muc_do: 'Lịch sự (丁寧語)',
          cau_tieng_nhat: 'もう昼ご飯を食べましたか。',
          cach_doc: 'もう ひるごはん を たべましたか。',
          tinh_huong: 'Giao tiếp hằng ngày với đồng nghiệp, người mới quen hoặc tại công xưởng.',
        },
        {
          muc_do: 'Kính ngữ (敬語)',
          cau_tieng_nhat: 'もうお食事は召し上がりましたか。 / いただきます。',
          cach_doc: 'もう おしょくじ は めしあがりましたか。 / いただきます。',
          tinh_huong: 'Dùng 召し上がる (Tôn kính ngữ) cho sếp/khách hàng, và いただく (Khiêm nhường ngữ) cho bản thân.',
        },
      ],
      sac_thai: {
        dong_nghia: [
          {
            tu: '食事する',
            cach_doc: 'しょくじする',
            khac_biet: 'Trang trọng hơn 食べる, mang nghĩa "dùng bữa" (không nói cụ thể ăn món gì).',
          },
          {
            tu: '食う',
            cach_doc: 'くう',
            khac_biet: 'Khẩu ngữ suồng sã (thường nam giới dùng với bạn thân), tuyệt đối tránh dùng với cấp trên.',
          },
        ],
        trai_nghia: [
          {
            tu: '飲む',
            cach_doc: 'のむ',
            nghia: 'Uống (chất lỏng, súp loãng, thuốc)',
          },
        ],
        luu_y_sai:
          'Trong tiếng Nhật, thuốc (薬) dùng 飲む chứ không dùng 食べる; súp lỏng như 味噌汁 cũng thường đi với 飲む.',
      },
      giai_thich: [
        {
          giai_thich_tieng_nhat: 'ご飯やおかずを口に入れて、かんで飲み込むことです。',
          phien_am_hiragana: 'ごはん や おかず を くち に いれて、かんで のみこむ こと です。',
          giai_thich_tieng_viet: 'Là việc đưa cơm hoặc thức ăn vào miệng, nhai rồi nuốt xuống.',
          danh_sach_tat_ca_tu_vung: [
            { tu_vung: 'ご飯', cach_doc: 'ごはん', y_nghia: 'Cơm, bữa ăn' },
            { tu_vung: '口', cach_doc: 'くち', y_nghia: 'Miệng' },
            { tu_vung: '入れる', cach_doc: 'いれる', y_nghia: 'Cho vào, đặt vào' },
            { tu_vung: '飲み込む', cach_doc: 'のみこむ', y_nghia: 'Nuốt xuống' },
          ],
        },
      ],
      vi_du: [
        {
          vi_du_tieng_nhat: '毎朝、パンと卵を食べます。',
          phien_am_hiragana: 'まいあさ、ぱん と たまご を たべます。',
          vi_du_tieng_viet: 'Mỗi sáng tôi ăn bánh mì và trứng.',
        },
        {
          vi_du_tieng_nhat: '日本のラーメンを食べてみたいです。',
          phien_am_hiragana: 'にほん の らーめん を たべてみたいです。',
          vi_du_tieng_viet: 'Tôi muốn ăn thử mì Ramen Nhật Bản.',
        },
      ],
    },
  },
];
