# Speech: SRT Translator final presentation

One section per slide of `SRT Translator - Final Presentation.pptx`. About **11 minutes** with the live demo, before the code walkthrough.

How to read it:
- *[Italic brackets]* are actions, not words to say.
- **Bold** words are the ones to stress.
- Most slides end with a line (after ➜) that leads into the next slide. Say it, then click.

Every fact here comes from the repository or from the live tests on Dec 6 and Dec 9, 2026.

---

## 1 · Movie night, in Mongolian *(0:20)*

Hello guys. My project is a **movie subtitle translator**.

Here is a quick preview of what it does.
*[Point at the left frame.]* First, you give it an **English** subtitle.
*[Point at the right frame.]* And as a result, you get the subtitle back in the language you prefer. In this case, **Mongolian**.

---

## 2 · Movie night was a disaster *(0:45)*

So why did I choose to build this?

My project category is "**scratch my own itch**". I built it for my own problem.

I had a **brand-new movie**, in great quality. But there were no Mongolian subtitles.
And streaming services won't have the movie for **weeks**, sometimes **months**.

My parents don't speak English. So they get bored, and they **lose the plot**.

So here was my idea. I heard that Google Translate was getting **really good** since it started using **LLMs**, even for languages like Mongolian.
So I thought: I just send **small chunks** of text to Google, get the results back, paste them in, and that's it. **Easy peasy.**

➜ *(Spoiler: it wasn't.)* But first, here is that idea, written as a product vision.

---

## 3 · Product vision *(0:30)*

This is my product vision, in the course format from week 3.

The most important line is "**THAT**": the app **joins speech** that continues across subtitle lines before it translates, and it **keeps the original timing**.

And let me be honest about who it's for: a **very small group**.
Tech-savvy people who find the movie themselves and can get the English subtitle file. For example, with the VLSub extension in VLC.

➜ Enough talking. Let me show you.

---

## 4 · Quick live demo *(1:30)*

*[Switch to Safari: srt-translator-tawny.vercel.app]*

This is the live site.

1. I open the **Reviewers Guide** and download the example file: 461 subtitle lines from *The Devil Wears Prada 2*, about 22 minutes.
2. *[Back to translator, drop the file in.]* It says **461 cues loaded**, and the file **stays on this device**.
3. *[Choose NMT, Mongolian, Adult.]* I choose NMT, Mongolian, and the Adult reading profile: 20 characters per second.
   Before I start, it shows the **translation cost**. We'll talk about who pays for that later.
4. *[Start translation.]* And… done. All 461 lines, in a few seconds.
5. *[Click Edit on one line.]* Every line can be **edited**. When every line is done, **Download** unlocks.

*[Switch back to the slides.]*

> If the internet fails, say: "The internet doesn't like me today, so slide 10 shows the same test," and jump to slide 10.

➜ That's the app today. But it didn't start like this.

---

## 5 · Before: the Week 1 MVP *(0:30)*

This is the "before". In week one, I vibe-coded the first version with Claude.
**One HTML file, 1,187 lines**: the page, the logic and the API calls, all mixed together.

It used **no API key**. It called an **undocumented** Google endpoint.
It worked, but it's not an official API, so I couldn't build a real product on it.

➜ The official API costs money. So the big question became: **who pays?**

---

## 6 · Who pays for translation? *(0:40)*

Remember the cost the demo showed? This is about who pays it, and this decision changed my whole architecture.

**Plan A**, on September 16: every visitor brings their own Google key.
But then every visitor needs their own Google Cloud **billing account**.
And nobody wants to paste a key that spends **real money** into a stranger's website.

So two days later, on September 18: **Plan B**. I use **my own key**, and it stays **on my server**.
Visitors need nothing, and the key never reaches the browser.
Right now it runs on Google Cloud's **$300 free-trial credit**.

➜ Keeping the key on a server changed the design. Here's what it looks like now.

---

## 7 · After: how it's built *(0:40)*

Three parts.

**Left:** the React app in your browser. It does all the subtitle work: reading the file, joining sentences, checking answers and building the download.

**Middle:** a small gateway on Vercel. It's the **only place that knows the key**. It checks every request and adds the key.

**Right:** Google Cloud Translation, with two models: **NMT** and **TLLM**.

**No database. No login.** Only the text is sent, never the file.
And no microservices: for a solo project, one small gateway is enough.

➜ Now let's follow one file through the system.

---

## 8 · One file, eight steps *(0:45)*

When you press Start, eight steps happen, and each one has its own file.

1. `srt.ts` reads the file and checks it strictly.
2. `groups.ts` joins lines that continue a sentence.
3. `batches.ts` packs them into requests.
4. `googleTranslate.ts` sends one batch at a time to my server.
5. The **gateway** checks it and adds the key.
6. **Google** translates.
7. Back in the browser, the answers are checked and split back into the original time slots.
8. You **review**, **edit** and **download**.

Only steps **five and six** leave your computer, and **only the text**.

➜ Step two is the interesting one. Let me show you why.

---

## 9 · Sentences, not fragments *(0:35)*

Subtitles cut sentences into pieces. If you translate each piece alone, you **lose the meaning**.

These are three real lines from the sample.
Lines 63 and 64 start with a **small letter**, so the app knows they continue line 62. It joins them into **one sentence**.

Google gets one full sentence and returns one full Mongolian sentence.
Then the app splits it back into the **same three time slots**.

Mongolian puts the verb at the end, so the pieces don't match the English word by word.
The split is **approximate**. That's why every line can be reviewed and edited.

➜ Of course, I had to test all of this on the real site.

---

## 10 · Testing it on production *(0:35)*

On December 6, I tested the live site, the way my Reviewer Guide says.
The result: **zero out of 461**.

Google dropped **one closing music note**. My check was too strict, so it threw away the whole batch, 128 lines, and **stopped**.

The fix: put a dropped music note back, and if one line is still bad, **only that line fails**. The rest keep going.

On December 9, after the fix went live: **461 out of 461**, in 4 requests and **3 seconds**.
Every timecode stayed exactly the same.

➜ Testing was one course topic. Here are the others.

---

## 11 · Course topics, applied *(0:35)*

Every week's topic left something real in my repository.

- **Agile:** sprint records.
- **Product:** two personas and eleven user stories.
- **Architecture:** six decision records, including why I chose **no microservices**.
- **Cloud:** Vercel, with two small functions.
- **Security:** the key lives only on the server, and I ran **three audits**.
- **Code style:** ESLint with **zero warnings**, and Prettier.
- **Testing:** **124** unit tests and **18** browser tests. Google is mocked, so the tests **never spend money**.
- **CI:** GitHub Actions runs all of it on every pull request.

➜ I didn't build all this alone. I worked with AI, and **AI makes mistakes**.

---

## 12 · What the AI got wrong *(0:35)*

I used three AI tools: **Claude** for the first version, **ChatGPT and Codex** from September to November, and **Claude Code** from October.

Three mistakes from my log that I caught:

1. The AI blamed a stopped translation on Google's "**DDoS protection**", with **no evidence**.
2. The React version showed lines joined **on screen**, but still sent them to Google **one by one**.
3. The server read a **different variable name** than my real `.env` file.

So since September 18, I have one rule: every AI change is **verified, documented and committed**.

➜ What did all this teach me?

---

## 13 · What I learned: be precise *(0:45)*

Lesson one: **be precise**. AI is great at writing code, but only as good as what I tell it.

My best trick: my **first prompt is always the project plan**.
I dump everything I imagine. Big, messy, broken English is fine.
What the project is. The workflow. What to check, and what happens on **every path**. What it should look like.
For the UI, I told it to use **Ant Design**, and to read Ant Design's `llms.txt` first.
For every other library, it reads the **docs** and saves the limits to **memory**.

After that: use **exact words**. **Show examples**, like screenshots and sample files. And **connect tools**: with GitHub and Vercel connected, it checks the build and the deployment for me.

➜ Lesson two is about rules.

---

## 14 · Rules first, code second *(0:30)*

I declare these **before** the AI writes anything.

- **Give it a memory:** what happened, why, and how. In my repo, that's `AGENTS.md` and my AI log.
- **Facts only:** never assume, never invent.
- **Stay in my folder:** never touch other folders, never delete my personal files.
- **Log everything:** every change, every decision.

➜ And these aren't just ideas. They're written down.

---

## 15 · My rules, written down *(0:25)*

`AGENTS.md` is the **first file every AI tool reads**. My development rules apply to me and the AI alike.

There are four groups:
- **facts only**;
- **keys and money**;
- **code**;
- and what happens after **every change**: prove it works, update the docs, log it, commit it, and **never push without my OK**.

➜ And one rule is more important than all the others.

---

## 16 · One unbreakable law *(0:15)*

*[Pause. Let them read it.]*

**Never paste a key into the chat. Keys live in `.env`.**

In my repo, `.env` is ignored by git. Only the placeholder names are committed.

➜ So, where is the project now?

---

## 17 · Fixed this week, and what's next *(0:45)*

Two problems are **fixed and live** since December 9.

- **The music note bug:** fixed.
- **TLLM**, the better model, used to fail with "**too many requests**". The reason: Google counts **every line**, and my project allows only **120 TLLM lines a minute**, but the app sent up to 128 at once. Now it sends at most 120 and **waits** between batches. The sample finishes in about three minutes.

Two things are still open.

- **Quality:** the Mongolian is **understandable, but not natural**. My favorite example: in the movie, someone says "we're… toast", meaning *we're finished*. NMT translated it as "**toasted bread**". *[Pause for the laugh.]* Next, I want to try **Gemini**, and give it the movie's plot.
- **Spending:** there's **no usage limit** yet, so every visitor spends my credit. Next: a per-visitor limit and a budget alert.

➜ Let me finish where I started.

---

## 18 · Thank you *(0:25)*

Back to movie night. My goal is simple: next time, my parents can **follow the plot**.

**Thank you.**

*[Point at the left QR code.]* You can try it yourself: this code opens the app. Open the Reviewer Guide, and translate the sample.

*[Point at the right QR code.]* This code opens my **GitHub repository**, for the **code walkthrough**. Pick any file, and I'll walk you through it.

I'm happy to take questions.
