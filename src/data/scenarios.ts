import type {
  RoleplayScenario,
  ScenarioCategoryId,
  ScenarioPhrase,
} from '../types/dictionary';

export interface ScenarioCategoryMeta {
  id: ScenarioCategoryId;
  label: string;
  jpLabel: string;
  description: string;
}

export const SCENARIO_CATEGORIES: readonly ScenarioCategoryMeta[] = [
  {
    id: 'xkld_life',
    label: 'Đời sống & XKLĐ',
    jpLabel: '生活・現場',
    description: 'Công xưởng, an toàn lao động, khám bệnh, hành chính và siêu thị tại Nhật.',
  },
  {
    id: 'office_it',
    label: 'Công sở & IT',
    jpLabel: 'ビジネス・IT',
    description: 'Kính ngữ (Keigo), báo cáo Horenso, trao đổi với khách hàng và họp kỹ thuật.',
  },
  {
    id: 'student_school',
    label: 'Học tập & Trường học',
    jpLabel: '学校・留学',
    description: 'Hỏi bài giảng viên, làm bài tập nhóm, phỏng vấn việc làm thêm và sinh hoạt ký túc.',
  },
  {
    id: 'jp_to_vn',
    label: 'Tiếng Việt cho người Nhật',
    jpLabel: '日本語で学ぶベトナム語',
    description: '挨拶・食事・仕事など、日本人がすぐ使えるベトナム語フレーズと発音。',
  },
] as const;

export const SCENARIO_PHRASES: readonly ScenarioPhrase[] = [
  // Đời sống & XKLĐ
  {
    id: 'xkld-1',
    category: 'xkld_life',
    subtopic: 'Công xưởng · An toàn',
    japanese: '機械から変な音がしています。確認していただけますか。',
    reading: 'きかいから へんな おとが しています。かくにんして いただけますか。',
    vietnamese: 'Máy phát ra tiếng lạ. Anh/chị kiểm tra giúp tôi được không ạ?',
    register: 'Lịch sự (丁寧)',
    note: 'Báo ngay cho tổ trưởng/班長 khi thấy thiết bị bất thường (nguyên tắc Horenso tại xưởng).',
  },
  {
    id: 'xkld-2',
    category: 'xkld_life',
    subtopic: 'Công xưởng · An toàn',
    japanese: 'すみません、この作業の手順をもう一度教えていただけますか。',
    reading: 'すみません、この さぎょうの てじゅんを もういちど おしえて いただけますか。',
    vietnamese: 'Xin lỗi, anh/chị có thể chỉ lại quy trình công đoạn này một lần nữa không ạ?',
    register: 'Lịch sự (丁寧)',
    note: 'Hỏi lại trước khi làm luôn được đánh giá cao hơn là tự đoán gây lỗi sản phẩm.',
  },
  {
    id: 'xkld-3',
    category: 'xkld_life',
    subtopic: 'Bệnh viện · Sức khỏe',
    japanese: '昨日の夜から熱があって、喉も痛いです。',
    reading: 'きのうの よるから ねつが あって、のども いたいです。',
    vietnamese: 'Từ tối hôm qua tôi bị sốt và đau họng nữa.',
    register: 'Lịch sự (丁寧)',
    note: 'Mẫu câu mô tả triệu chứng ngắn gọn khi đi khám tại phòng khám (クリニック).',
  },
  {
    id: 'xkld-4',
    category: 'xkld_life',
    subtopic: 'Hành chính · Konbini',
    japanese: '住民票を発行してほしいのですが、申請書はどれですか。',
    reading: 'じゅうみんひょうを はっこうして ほしいのですが、しんせいしょは どれですか。',
    vietnamese: 'Tôi muốn xin cấp giấy cư trú (Juminhyo), tờ khai nào vậy ạ?',
    register: 'Lịch sự (丁寧)',
    note: 'Dùng tại ủy ban quận/thành phố (区役所・市役所). Nhớ mang thẻ ngoại kiều (在留カード).',
  },
  {
    id: 'xkld-5',
    category: 'xkld_life',
    subtopic: 'Xin nghỉ ốm',
    japanese: '体調が悪いため、本日はお休みをいただいてもよろしいでしょうか。',
    reading: 'たいちょうが わるいため、ほんじつは おやすみを いただいても よろしいでしょうか。',
    vietnamese: 'Vì sức khỏe không tốt nên hôm nay cho phép tôi xin nghỉ được không ạ?',
    register: 'Kính ngữ nhẹ',
    note: 'Nên gọi điện hoặc nhắn trước giờ vào ca ít nhất 30–60 phút.',
  },

  // Công sở & IT
  {
    id: 'office-1',
    category: 'office_it',
    subtopic: 'Horenso · Tiến độ',
    japanese: '恐れ入りますが、仕様の変更について一点確認させていただいてもよろしいでしょうか。',
    reading: 'おそれいりますが、しようの へんこうについて いってん かくにんさせて いただいても よろしいでしょうか。',
    vietnamese: 'Xin phép làm phiền, tôi muốn xác nhận một điểm về thay đổi đặc tả (spec) được không ạ?',
    register: 'Kính ngữ (敬語)',
    note: 'Dùng từ đệm 恐れ入りますが (cushion word) để mở đầu câu hỏi cực kỳ mềm mại với khách Nhật.',
  },
  {
    id: 'office-2',
    category: 'office_it',
    subtopic: 'IT · Báo lỗi / Trễ hạn',
    japanese: '現在原因を調査しております。本日17時までに改めてご報告いたします。',
    reading: 'げんざい げんいんを ちょうさして おります。ほんじつ じゅうしちじまでに あらためて ごほうこく いたします。',
    vietnamese: 'Hiện chúng tôi đang điều tra nguyên nhân. Tôi sẽ báo cáo lại trước 17h hôm nay.',
    register: 'Kính ngữ (謙譲語)',
    note: 'Luôn kèm mốc thời gian báo cáo lại cụ thể để tạo sự an tâm cho khách hàng.',
  },
  {
    id: 'office-3',
    category: 'office_it',
    subtopic: 'Email · Xác nhận',
    japanese: 'お忙しいところ恐縮ですが、添付資料をご確認のほどよろしくお願いいたします。',
    reading: 'おいそがしい ところ きょうしゅくですが、てんぷ しりょうを ごかくにんの ほど よろしく おねがい いたします。',
    vietnamese: 'Rất ngại làm phiền lúc anh/chị bận rộn, nhờ anh/chị xem giúp tài liệu đính kèm ạ.',
    register: 'Kính ngữ (ビジネスメール)',
    note: 'Mẫu câu kinh điển dùng cuối email công việc tại Nhật.',
  },
  {
    id: 'office-4',
    category: 'office_it',
    subtopic: 'Họp nhóm · Đề xuất',
    japanese: '別の案として、この処理はキャッシュした方がパフォーマンスが上がると思います。',
    reading: 'べつの あんとして、この しょりは キャッシュした ほうが パフォーマンスが あがると おもいます。',
    vietnamese: 'Như một phương án khác, tôi nghĩ cache xử lý này sẽ giúp cải thiện hiệu năng hơn.',
    register: 'Lịch sự công sở',
    note: 'Tránh phủ định trực tiếp ý kiến đồng nghiệp; hãy dùng 別の案として (như một phương án khác).',
  },

  // Học tập & Trường học
  {
    id: 'student-1',
    category: 'student_school',
    subtopic: 'Hỏi giảng viên',
    japanese: '先生、さきほどの文法の違いがよく分からなかったので、もう少し詳しく教えていただけますか。',
    reading: 'せんせい、さきほどの ぶんぽうの ちがいが よく わからなかったので、もうすこし くわしく おしえて いただけますか。',
    vietnamese: 'Thưa thầy/cô, điểm khác biệt ngữ pháp lúc nãy em chưa hiểu rõ, thầy/cô giải thích kỹ hơn giúp em được không ạ?',
    register: 'Lịch sự (丁寧)',
    note: 'Dùng 教えていただけますか với giảng viên thay vì 教えてくれますか.',
  },
  {
    id: 'student-2',
    category: 'student_school',
    subtopic: 'Thảo luận nhóm',
    japanese: '発表の資料づくりは私が担当しますね。いつまでにまとめましょうか。',
    reading: 'はっぴょうの しりょうづくりは わたしが たんとうしますね。いつまでに まとめましょうか。',
    vietnamese: 'Phần làm slide thuyết trình để mình phụ trách nhé. Mình chốt xong trước khi nào nhỉ?',
    register: 'Lịch sự thân thiện',
    note: 'Phù hợp khi làm việc nhóm với bạn học người Nhật hoặc senpai.',
  },
  {
    id: 'student-3',
    category: 'student_school',
    subtopic: 'Phỏng vấn Baito',
    japanese: '平日の夕方と土日に入ることができます。精一杯頑張ります。',
    reading: 'へいじつの ゆうがたと どにちに はいることが できます。せいいっぱい がんばります。',
    vietnamese: 'Em có thể làm ca chiều tối các ngày trong tuần và thứ Bảy, Chủ Nhật. Em sẽ cố gắng hết sức.',
    register: 'Lịch sự (面接)',
    note: 'Nêu rõ khung giờ làm việc được là điểm cộng lớn khi phỏng vấn làm thêm tại Nhật.',
  },

  // Tiếng Việt cho người Nhật
  {
    id: 'jpvn-1',
    category: 'jp_to_vn',
    subtopic: '挨拶 · Chào hỏi',
    japanese: 'はじめまして、田中と申します。よろしくお願いします。',
    reading: 'はじめまして、たなかと もうします。よろしく おねがいします。',
    vietnamese: 'Xin chào, tôi tên là Tanaka. Rất vui được gặp anh/chị.',
    register: '丁寧（ベトナム語）',
    note: '相手が年上の男性なら anh、年上の女性なら chị、年下なら em を使います。',
  },
  {
    id: 'jpvn-2',
    category: 'jp_to_vn',
    subtopic: '食事 · Gọi món',
    japanese: '牛肉のフォーを1杯ください。パクチー抜きでお願いします。',
    reading: 'ぎゅうにくの フォーを いっぱい ください。パクチー ぬきで おねがいします。',
    vietnamese: 'Cho tôi một bát phở bò, không bỏ rau mùi nhé.',
    register: '日常（北部・南部差あり）',
    note: '北部では bát / rau mùi、南部では tô / ngò rí と言うとより自然です。',
  },
  {
    id: 'jpvn-3',
    category: 'jp_to_vn',
    subtopic: '仕事 · Cảm ơn & Nhờ vả',
    japanese: 'いつもサポートしていただきありがとうございます。大変助かりました。',
    reading: 'いつも サポートして いただき ありがとうございます。たいへん たすかりました。',
    vietnamese: 'Cảm ơn anh/chị luôn hỗ trợ. Anh/chị đã giúp tôi rất nhiều ạ.',
    register: 'ビジネス（丁寧）',
    note: '文末に「ạ（ア）」を付けると、日本語の敬語のように丁寧な響きになります。',
  },
  {
    id: 'jpvn-4',
    category: 'jp_to_vn',
    subtopic: '移動 · Hỏi giá / Đường',
    japanese: 'これはいくらですか。少し安くしてもらえますか。',
    reading: 'これは いくらですか。すこし やすく して もらえますか。',
    vietnamese: 'Cái này bao nhiêu tiền ạ? Giảm giá một chút được không ạ?',
    register: '日常（買い物）',
    note: '「bao nhiêu（いくら）」は市場やタクシーなどで最もよく使う表現です。',
  },
] as const;

export const ROLEPLAY_SCENARIOS: readonly RoleplayScenario[] = [
  {
    id: 'rp-factory-safety',
    category: 'xkld_life',
    title: 'Báo lỗi máy tại công xưởng',
    subtitle: 'Giao tiếp thực tế với tổ trưởng (班長) theo nguyên tắc Horenso',
    partnerRole: 'Tổ trưởng nhà máy người Nhật (班長)',
    userGoal: 'Báo máy có tiếng kêu lạ, hỏi xem có nên dừng máy và kiểm tra sản phẩm lỗi không.',
    openingJp: 'お疲れさま。ラインの調子はどう？何かあった？',
    openingReading: 'おつかれさま。ラインの ちょうしは どう？ なにか あった？',
    openingVi: 'Vất vả rồi. Dây chuyền chạy ổn không? Có chuyện gì à?',
    suggestedReplies: [
      {
        text: 'お疲れ様です。3番の機械から変な音がしています。確認していただけますか。',
        hint: 'Báo máy số 3 có tiếng lạ và nhờ kiểm tra',
      },
      {
        text: 'すみません、念のため機械を止めた方がいいでしょうか。',
        hint: 'Hỏi xem có nên dừng máy cho chắc không',
      },
    ],
    direction: 'jp_practice',
  },
  {
    id: 'rp-clinic',
    category: 'xkld_life',
    title: 'Khám bệnh tại phòng khám Nhật',
    subtitle: 'Mô tả triệu chứng và hỏi cách uống thuốc với bác sĩ',
    partnerRole: 'Bác sĩ phòng khám nội khoa (内科の先生)',
    userGoal: 'Nói rõ triệu chứng sốt/đau họng từ hôm qua và hỏi có dị ứng thuốc hay lưu ý uống thuốc không.',
    openingJp: 'こんにちは。今日はどのような症状でお越しになりましたか。',
    openingReading: 'こんにちは。きょうは どのような しょうじょうで おこしに なりましたか。',
    openingVi: 'Chào bạn. Hôm nay bạn đến khám vì triệu chứng gì vậy?',
    suggestedReplies: [
      {
        text: '昨日の夜から熱があって、喉も痛いです。',
        hint: 'Kể triệu chứng sốt và đau họng từ tối qua',
      },
      {
        text: '薬は食後に飲めばいいですか。',
        hint: 'Hỏi cách uống thuốc sau ăn',
      },
    ],
    direction: 'jp_practice',
  },
  {
    id: 'rp-it-client',
    category: 'office_it',
    title: 'Trao đổi đổi Spec với khách hàng IT',
    subtitle: 'Luyện kính ngữ Keigo, xin xác nhận phạm vi và báo ảnh hưởng tiến độ',
    partnerRole: 'PM khách hàng Nhật (クライアントPM)',
    userGoal: 'Xác nhận rõ yêu cầu thay đổi và đề xuất lùi lịch release 2 ngày một cách lịch sự.',
    openingJp: 'お世話になっております。先ほどお送りした画面仕様の変更、今週末のリリースに間に合いそうでしょうか。',
    openingReading: 'おせわになって おります。さきほど おおくりした がめんしようの へんこう、こんしゅうまつの リリースに まにあいそう でしょうか。',
    openingVi: 'Cảm ơn sự hợp tác của anh/chị. Thay đổi spec màn hình tôi vừa gửi, liệu có kịp release cuối tuần này không ạ?',
    suggestedReplies: [
      {
        text: '恐れ入りますが、テスト工数を含めますと来週火曜日までお時間をいただけますでしょうか。',
        hint: 'Xin thêm thời gian đến thứ 3 tuần sau tính cả công test',
      },
      {
        text: '承知いたしました。影響範囲を確認し、本日17時までにご連絡いたします。',
        hint: 'Xác nhận sẽ check ảnh hưởng và báo lại trước 17h',
      },
    ],
    direction: 'jp_practice',
  },
  {
    id: 'rp-sensei',
    category: 'student_school',
    title: 'Hỏi bài & xin gia hạn nộp báo cáo',
    subtitle: 'Luyện lịch sự với giảng viên đại học / trường Nhật ngữ',
    partnerRole: 'Giảng viên tiếng Nhật (大学の先生)',
    userGoal: 'Hỏi cách phân biệt ngữ pháp hoặc lịch sự xin tư vấn về đề tài báo cáo.',
    openingJp: 'はい、どうぞ。レポートの件ですか？何か困っていることがありますか。',
    openingReading: 'はい、どうぞ。レポートの けんですか？ なにか こまっている ことが ありますか。',
    openingVi: 'Ừ, vào đi em. Chuyện bài báo cáo à? Em đang gặp khó khăn gì sao?',
    suggestedReplies: [
      {
        text: '先生、テーマの絞り方について少しご相談させていただいてもよろしいでしょうか。',
        hint: 'Xin phép trao đổi về cách thu hẹp chủ đề',
      },
      {
        text: 'お忙しいところすみません。参考文献の書き方を教えていただけますか。',
        hint: 'Hỏi cách ghi tài liệu tham khảo',
      },
    ],
    direction: 'jp_practice',
  },
  {
    id: 'rp-vn-restaurant',
    category: 'jp_to_vn',
    title: 'ハノイのフォー屋さんで注文する',
    subtitle: 'ベトナム語の実践会話（声調・丁寧表現のフィードバック付き）',
    partnerRole: 'Chủ quán phở thân thiện tại Hà Nội',
    userGoal: 'Gọi món phở bò, hỏi không bỏ rau mùi / ít cay và gọi thêm trà đá bằng tiếng Việt.',
    openingJp: 'いらっしゃいませ！今日は何になさいますか？牛肉のフォーがおすすめですよ。',
    openingReading: 'いらっしゃいませ！きょうは なにに なさいますか？ぎゅうにくの フォーが おすすめですよ。',
    openingVi: 'Chào anh/chị ạ! Hôm nay anh/chị dùng gì ạ? Phở bò tái chín quán em ngon lắm!',
    suggestedReplies: [
      {
        text: 'Cho tôi một bát phở bò tái, không bỏ rau mùi nhé.',
        hint: '牛肉のレアフォーを1杯、パクチー抜きで',
      },
      {
        text: 'Cho tôi thêm một cốc trà đá nữa ạ.',
        hint: '冷たいお茶（チャダー）も1杯ください',
      },
    ],
    direction: 'vn_practice',
  },
] as const;
