// ===== 網站設定（只需改這個檔） =====
window.LP_CONFIG = {
  // 網站名稱
  SITE_TITLE: '英聽練習',

  // Google Apps Script 網頁應用程式網址（部署後貼上，結尾是 /exec）
  // 留空 = 不回傳成績（只在學生端顯示結果）
  SHEET_ENDPOINT: 'https://script.google.com/macros/s/AKfycbz-_I1Npe34Br8-AmOG4RCfxpWKHY7MgDusHyzauPG4_X0CcuqypUF6J9RMpGGcaai7/exec',

  // 班級下拉選單；留空陣列 [] = 讓學生自行輸入
  CLASSES: [],

  // 預設每題可播放次數（各回可在 data.js 用 playLimit 覆寫）
  DEFAULT_PLAY_LIMIT: 2,

  // 送出後是否允許重新作答（各回可用 allowRetake 覆寫）
  DEFAULT_ALLOW_RETAKE: false,

  // 學生交卷後，替每題錯題勾選的自評原因
  REFLECT_OPTIONS: [
    '單字聽不懂',
    '單字聽懂但沒抓到重點',
    '速度太快跟不上',
    '被選項裡聽到的字誤導',
    '句意或慣用語不懂',
    '粗心選錯'
  ]
};
