# 英聽練習網站（會考英聽格式）

## 檔案結構

```
index.html          題組列表（首頁）
quiz.html           作答頁
teacher.html        老師分析頁（不會出現在首頁，網址自己收好）
config.js           網站設定（成績回傳網址、班級清單、播放次數）
assets/style.css    樣式
assets/app.js       作答程式
assets/teacher.js   老師分析程式
sets/index.js       題組清單
sets/<題組代號>/     每一回一個資料夾：data.js + 音檔 + 圖片
apps-script/Code.gs 成績接收程式（貼到 Google Apps Script，不用上傳到 GitHub）
```

## 一、架到 GitHub Pages

1. 在 GitHub 建一個新 repo（例如 `listening`），把 `apps-script/` 以外的檔案全部上傳。
2. repo → Settings → Pages → Source 選 `Deploy from a branch`，Branch 選 `main`、資料夾 `/ (root)` → Save。
3. 約一分鐘後網址會是 `https://skyyuuuuu.github.io/listening/`。

## 二、設定成績回傳 Google 試算表

1. 新建一個 Google 試算表（例如「英聽練習成績」）。
2. 擴充功能 → Apps Script，刪掉預設內容，貼上 `apps-script/Code.gs`。
   **把第一行附近的 `TEACHER_KEY = '請改成你的密碼'` 改成你自己的密碼**，儲存。
3. 右上「部署」→「新增部署作業」→ 類型選「網頁應用程式」
   - 執行身分：**我**
   - 誰可以存取：**所有人**
4. 授權後複製「網頁應用程式網址」（結尾是 `/exec`）。
5. 打開 `config.js`，把網址貼到 `SHEET_ENDPOINT: ''` 的引號中，上傳覆蓋。
6. 用瀏覽器打開那個 `/exec` 網址，看到「運作中」就代表成功。

試算表會自動產生：
- **總表**：所有題組、所有學生的成績一覽。
- **錯因明細**：每位學生的每一題錯題一列，含考點、錯因類型、學生自評。
- **每回一個工作表**：第 2 列是正確答案，每位學生一列，答錯的格子標紅、顯示「B ✗」。

## 錯因分析

**學生端（交卷後）**
- 錯因分析卡：最常掉進的陷阱、各考點答對情形、針對前三種錯因的建議。
- 每題錯題顯示「你選的 B 為什麼錯？」和錯因類型標籤。
- 學生替每題錯題勾選自評原因，按「送出錯因自評」回傳（可修改後再送）。自評選項在 `config.js` 的 `REFLECT_OPTIONS` 修改。

**老師分析頁**：`https://skyyuuuuu.github.io/listening/teacher.html`
- 輸入 Code.gs 裡設定的密碼即可讀取，可依班級、第一次／最新一次作答篩選。
- 交卷人數、平均答對率、最需講解的題目。
- 全班錯因類型排行、學生自評錯因排行、各考點答對率。
- 每題答對率與選項分布（綠＝正解、橘＝最多人選的誘答，附誘答說明）。
- 學生列表：錯題題號與主要錯因。

**錯因類型（出題時統一使用）**
音近混淆、數字時間、關鍵字陷阱、疑問詞誤判、細節遺漏、推論判斷、慣用語、否定轉折
（系統另會自動標記「未作答」；想加新類型與建議，可在 `config.js` 加 `TRAP_TIPS: { '類型': '建議' }`）

> 之後若修改 Code.gs，要「部署 → 管理部署作業 → 編輯 → 版本選新版本」，網址才會沿用。

## 三、每次新增一回

把題目（PDF／圖片／文字）和音檔傳給 Claude，會拿到：
- `sets/<代號>/` 資料夾（data.js + 音檔 + 圖片）
- 更新後的 `sets/index.js`

把這兩樣上傳到 repo 即可，其他檔案不用動。

## 防作弊機制

- 播放中無法暫停、拖曳；暫停即視為播完。
- 每題播放次數用完就鎖定，答案與播放次數存在瀏覽器裡，重新整理也不會恢復。
- 同一台裝置、同一班級座號已被別的姓名使用時會擋下。
- 音檔載入失敗不扣次數。

> 學生換瀏覽器或用無痕模式可以重來，這是純前端網站的限制；試算表的「第幾次」與送出時間可以協助判斷。

## data.js 格式（給 Claude 參考）

```js
registerSet({
  id: '2026-12-10',            // 與資料夾同名
  title: '第 3 回 會考英聽模擬',
  playLimit: 2,                // 可省略，預設用 config.js
  allowRetake: false,          // 可省略
  sections: [
    { title: '第一部分：辨識句意', instruction: '…',
      questions: [
        { audio: 'q01.mp3',      // 同資料夾音檔；也可加 start / end（秒）切同一個長音檔
          skill: '動作辨識',      // 考點
          options: [
            { key: 'A', image: 'q01a.png', trap: '關鍵字陷阱', why: '為什麼會選錯這個' },  // 錯誤選項標錯因
            { key: 'B', image: 'q01b.png' },                                              // 正解不用標
            { key: 'C', image: 'q01c.png', trap: '音近混淆', why: '…' } ],
          // 或整張圖 image: 'q01.png' 搭配 options 只放 key
          answer: 'B', transcript: '…', explanation: '…' }
      ] },
    { title: '第二部分：基本問答', questions: [ { audio: 'q04.mp3', options: [ { key: 'A', text: '…' } ], answer: 'A' } ] },
    { title: '第三部分：言談理解', questions: [ { audio: 'q11.mp3', prompt: '（可選）印出的題幹', options: [...], answer: 'C' } ] }
  ]
});
```
