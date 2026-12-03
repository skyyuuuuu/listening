// 示範題組：沒有音檔，改用瀏覽器語音合成（tts）朗讀，方便先測試網站流程。
// 正式題組會用 audio: 'q01.mp3' 指向同資料夾內的音檔。
// skill = 考點；每個錯誤選項的 trap = 錯因類型、why = 為什麼會選錯。
registerSet({
  id: 'demo',
  title: '示範題組（語音合成）',
  playLimit: 2,
  sections: [
    {
      title: '第一部分：辨識句意',
      instruction: '每題請聽音檔，選出與所聽到的內容最相符的圖片。',
      questions: [
        {
          tts: 'The girl is riding a bike in the park.',
          skill: '動作辨識',
          options: [
            { key: 'A', emoji: '🏊‍♀️', trap: '關鍵字陷阱', why: '有聽到 park 就選了戶外活動，但動詞是 riding（騎）。' },
            { key: 'B', emoji: '🚴‍♀️' },
            { key: 'C', emoji: '🏃‍♀️', trap: '音近混淆', why: 'riding 和 running 開頭相似，要聽完整個字。' }
          ],
          answer: 'B',
          transcript: 'The girl is riding a bike in the park.',
          explanation: 'riding a bike = 騎腳踏車。'
        },
        {
          tts: 'It is raining, so Tom is taking an umbrella with him.',
          skill: '天氣',
          options: [
            { key: 'A', emoji: '☀️', trap: '細節遺漏', why: '沒抓到 raining，句中沒有提到晴天。' },
            { key: 'B', emoji: '⛄', trap: '細節遺漏', why: '天氣是下雨（raining）不是下雪（snowing）。' },
            { key: 'C', emoji: '☔' }
          ],
          answer: 'C',
          transcript: 'It is raining, so Tom is taking an umbrella with him.',
          explanation: 'raining、umbrella（雨傘）是關鍵字。'
        }
      ]
    },
    {
      title: '第二部分：基本問答',
      instruction: '每題請聽音檔，選出最適合的回應。',
      questions: [
        {
          tts: 'How often do you go to the library?',
          skill: '疑問詞',
          options: [
            { key: 'A', text: 'Twice a week.' },
            { key: 'B', text: 'For two hours.', trap: '疑問詞誤判', why: 'For two hours 回答的是 How long（多久），題目問的是 How often（多常）。' },
            { key: 'C', text: 'By bus.', trap: '疑問詞誤判', why: 'By bus 回答的是 How（怎麼去），不是頻率。' }
          ],
          answer: 'A',
          transcript: 'How often do you go to the library?',
          explanation: 'How often 問「頻率」，要回答次數，例如 twice a week。'
        },
        {
          tts: 'Would you mind closing the window?',
          skill: '請求與回應',
          options: [
            { key: 'A', text: 'Yes, it is.', trap: '慣用語', why: 'Would you mind 不是 be 動詞問句，不能用 Yes, it is 回答。' },
            { key: 'B', text: 'Not at all.' },
            { key: 'C', text: 'I like windows.', trap: '關鍵字陷阱', why: '選項重複了聽到的 window，但和請求無關。' }
          ],
          answer: 'B',
          transcript: 'Would you mind closing the window?',
          explanation: 'Would you mind...? 是「你介意…嗎？」，答應時說 Not at all（一點也不介意）。'
        }
      ]
    },
    {
      title: '第三部分：言談理解',
      instruction: '每題請聽對話或短文，再依所聽到的問題選出正確答案。',
      questions: [
        {
          tts: [
            { who: 'W', text: 'Hi, Ben. Are you free this Saturday?' },
            { who: 'M', text: 'Sorry, I have a piano lesson in the morning, but I am free in the afternoon.' },
            { who: 'W', text: 'Great. Let us see a movie at three, then.' },
            { who: 'N', text: 'Question: What will Ben do on Saturday morning?' }
          ],
          skill: '細節理解',
          options: [
            { key: 'A', text: 'See a movie.', trap: '細節遺漏', why: '看電影是下午三點，題目問的是早上（morning）。' },
            { key: 'B', text: 'Take a piano lesson.' },
            { key: 'C', text: 'Stay at home.', trap: '否定轉折', why: 'Ben 說 Sorry… but…，but 前面是早上的安排（鋼琴課），不是待在家。' }
          ],
          answer: 'B',
          transcript: 'W: Hi, Ben. Are you free this Saturday?\nM: Sorry, I have a piano lesson in the morning, but I am free in the afternoon.\nW: Great. Let us see a movie at three, then.\nQuestion: What will Ben do on Saturday morning?',
          explanation: 'Ben 早上有鋼琴課，看電影是下午三點。'
        },
        {
          tts: [
            { who: 'N', text: 'Good morning, everyone. Today our school bus will leave at seven thirty instead of seven. Please do not be late.' },
            { who: 'N', text: 'Question: What time will the school bus leave today?' }
          ],
          skill: '數字時間',
          options: [
            { key: 'A', text: 'At 7:00.', trap: '否定轉折', why: 'instead of seven 是「而不是七點」，七點是原本的時間。' },
            { key: 'B', text: 'At 7:13.', trap: '音近混淆', why: '把 thirty（30）聽成 thirteen（13）；thirty 重音在前，thirteen 重音在後。' },
            { key: 'C', text: 'At 7:30.' }
          ],
          answer: 'C',
          transcript: 'Good morning, everyone. Today our school bus will leave at seven thirty instead of seven. Please do not be late.\nQuestion: What time will the school bus leave today?',
          explanation: 'instead of seven = 而不是七點；改成 seven thirty（7:30）。'
        }
      ]
    }
  ]
});
