import type { HistoryItem } from '../types/dictionary';

export const SEED_HISTORY: HistoryItem[] = [
  {
    tu: '日本語',
    savedAt: 1733800000000,
    data: {
      tu_tieng_nhat: '日本語',
      cach_doc: 'にほんご',
      am_han_viet: 'NHẬT BẢN NGỮ',
      nghia_tieng_viet: 'Tiếng Nhật',
      giai_thich: [
        {
          giai_thich_tieng_nhat: '日本の人が毎日話す言葉です。',
          phien_am_hiragana: 'にほん の ひと が まいにち はなす ことば です。',
          giai_thich_tieng_viet: 'Là ngôn ngữ mà người Nhật Bản sử dụng để giao tiếp hàng ngày.',
          danh_sach_tat_ca_tu_vung: [
            { tu_vung: '日本', cach_doc: 'にほん', y_nghia: 'Nhật Bản' },
            { tu_vung: '毎日', cach_doc: 'まいにち', y_nghia: 'Mỗi ngày, hàng ngày' },
            { tu_vung: '話す', cach_doc: 'はなす', y_nghia: 'Nói chuyện' },
            { tu_vung: '言葉', cach_doc: 'ことば', y_nghia: 'Ngôn ngữ, từ ngữ' },
          ],
        },
      ],
      vi_du: [
        {
          vi_du_tieng_nhat: '私は毎日日本語を勉強しています。',
          phien_am_hiragana: 'わたし は まいにち にほんご を べんきょう しています。',
          vi_du_tieng_viet: 'Tôi đang học tiếng Nhật mỗi ngày.',
        },
      ],
    },
  },
  {
    tu: '開発',
    savedAt: 1733800060000,
    data: {
      tu_tieng_nhat: '開発',
      cach_doc: 'かいはつ',
      am_han_viet: 'KHAI PHÁT',
      nghia_tieng_viet: 'Phát triển (phần mềm, hệ thống, sản phẩm)',
      giai_thich: [
        {
          giai_thich_tieng_nhat: '新しいアプリやシステムを作ることです。',
          phien_am_hiragana: 'あたらしい あぷり や しすてむ を つくる こと です。',
          giai_thich_tieng_viet: 'Là việc xây dựng, tạo ra một ứng dụng hoặc hệ thống mới.',
          danh_sach_tat_ca_tu_vung: [
            { tu_vung: '新しい', cach_doc: 'あたらしい', y_nghia: 'Mới' },
            { tu_vung: '作る', cach_doc: 'つくる', y_nghia: 'Tạo ra, làm ra' },
            { tu_vung: 'アプリ', cach_doc: 'あぷり', y_nghia: 'Ứng dụng' },
            { tu_vung: 'システム', cach_doc: 'しすてむ', y_nghia: 'Hệ thống' },
          ],
        },
      ],
      vi_du: [
        {
          vi_du_tieng_nhat: 'チームでウェブサービスを開発します。',
          phien_am_hiragana: 'ちーむ で うぇぶさーびす を かいはつ します。',
          vi_du_tieng_viet: 'Cả nhóm cùng phát triển dịch vụ web.',
        },
      ],
    },
  },
  {
    tu: '設計',
    savedAt: 1733800120000,
    data: {
      tu_tieng_nhat: '設計',
      cach_doc: 'せっけい',
      am_han_viet: 'THIẾT KẾ',
      nghia_tieng_viet: 'Thiết kế (kiến trúc, hệ thống, bản vẽ)',
      giai_thich: [
        {
          giai_thich_tieng_nhat: '作る前に、形や動きを細かく決めることです。',
          phien_am_hiragana: 'つくる まえ に、かたち や うごき を こまかく きめる こと です。',
          giai_thich_tieng_viet: 'Là việc xác định chi tiết hình dạng và cách hoạt động trước khi tiến hành chế tạo.',
          danh_sach_tat_ca_tu_vung: [
            { tu_vung: '前', cach_doc: 'まえ', y_nghia: 'Trước' },
            { tu_vung: '形', cach_doc: 'かたち', y_nghia: 'Hình dạng, cấu trúc' },
            { tu_vung: '動き', cach_doc: 'うごき', y_nghia: 'Chuyển động, hoạt động' },
            { tu_vung: '決める', cach_doc: 'きめる', y_nghia: 'Quyết định' },
          ],
        },
      ],
      vi_du: [
        {
          vi_du_tieng_nhat: '画面の設計書を確認してください。',
          phien_am_hiragana: 'がめん の せっけいしょ を かくにん してください。',
          vi_du_tieng_viet: 'Hãy kiểm tra tài liệu thiết kế màn hình.',
        },
      ],
    },
  },
  {
    tu: '勉強',
    savedAt: 1733800180000,
    data: {
      tu_tieng_nhat: '勉強',
      cach_doc: 'べんきょう',
      am_han_viet: 'MIỄN CƯỠNG (Học tập)',
      nghia_tieng_viet: 'Học tập, nghiên cứu',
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
];
