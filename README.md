# Pennywise

A personal finance assistant for the web. Set a monthly budget for each category, record your expenses, follow a savings goal and the stocks you own, and ask an AI for advice that uses your own numbers. It works on a computer and on a phone, and every service it uses has a free plan.

![The dashboard with spending, savings and budgets](docs/screenshots/dashboard.png)

## 1. What problem does it solve?

Many students and young earners don't know where their money goes until the month is over. A spreadsheet takes discipline, and banking apps show transactions but don't say whether you are on track or what to change.

Pennywise keeps budgets, expenses, savings and investments in one place, warns you when a category goes over its limit, and turns your figures into plain advice: what you spent, where you are over, and how long your savings goal will take at this pace.

## 2. What makes it an AI application?

Two parts use AI:

- **AI Feedback** reads your expenses for a period you choose, together with your budget limits, salary and savings goal, and writes a review with recommendations and the time it will take to reach your goal.
- **AI Chatbot** answers questions about budgeting, saving and investing. A model trained for this project (TF-IDF features and a Multinomial Naive Bayes classifier, in [`ml-model-training/`](ml-model-training)) first decides whether the question is about expenses, budgets or investments. The app then gives Google Gemini instructions for that kind of question, a summary of your own data and your question.

The totals on every page are calculated by the app from the database, not by the AI. The AI only writes the explanation and the advice.

## 3. Architecture

```mermaid
flowchart LR
  B["Browser<br/>computer or phone"] --> N["Next.js<br/>pages and API routes"]
  N --> M[("MongoDB Atlas<br/>users, budgets, expenses,<br/>goals, stocks")]
  N --> C["Question classifier<br/>Naive Bayes, inside the app"]
  N --> G["Google Gemini<br/>feedback and answers"]
  N --> S["Alpha Vantage and Finnhub<br/>market movers and news"]
  N --> X["Cloudinary, Gmail, Google sign-in<br/>avatars, email codes, login"]
```

Every API route that reads or changes user data checks the login session and only touches the data of the user who is signed in. Only sign-up, the email code check and login are open. Keys for the outside services stay on the server.

## 4. Features

- **Dashboard** with spending, number of expenses and savings for a period, a savings goal with progress, charts of spending over time, expenses against savings, and spending by category.
- **Budgets** per category and month, with progress bars, a warning when a limit is passed and a notification the first time it happens.
- **Expenses** to add, edit, delete, search (by description or category) and filter by period.
- **AI Feedback** for any period you choose.
- **AI Chatbot** as a conversation: suggested questions to start, and follow-up questions that build on earlier answers.
- **Investments**: today's biggest market movers, news about the stocks you own, and your own list of stocks.
- **Accounts** with email and password (verified by a code sent by email) or Google sign-in, a profile with name, monthly salary and currency, a profile picture and a password change. Repeated wrong passwords lock the account for a while.

| | |
|---|---|
| ![Budgets for the month](docs/screenshots/budget.png) | ![Expense history](docs/screenshots/expenses.png) |
| ![AI Feedback for a chosen period](docs/screenshots/feedback.png) | ![An answer from the AI Chatbot](docs/screenshots/chatbot.png) |
| ![Market movers and stock news](docs/screenshots/investment.png) | ![The start page](docs/screenshots/home.png) |

On a phone:

<img src="docs/screenshots/phone-dashboard.png" alt="The dashboard on a phone" width="260"> <img src="docs/screenshots/phone-budget.png" alt="Budgets on a phone" width="260"> <img src="docs/screenshots/phone-feedback.png" alt="AI Feedback on a phone" width="260">

The screenshots use sample data. Because no real AI or market keys were used, the AI answers and the market data in them are sample text, written to match the sample data.

## 5. Technologies

| Part | Used |
|---|---|
| AI | Google Gemini (default model `gemini-flash-lite-latest`), a TF-IDF and Multinomial Naive Bayes classifier trained with scikit-learn |
| App | Next.js 15 (App Router and API routes), React 19, TypeScript |
| Interface | Tailwind CSS, shadcn/ui (Radix), Recharts, React Hook Form, Zod |
| Data and login | MongoDB with Mongoose, NextAuth (email and password, Google), bcrypt |
| Outside services | Alpha Vantage (market movers), Finnhub (news), Cloudinary (pictures), Gmail (verification codes) |

All of it is free to use:

| Service | Free plan used |
|---|---|
| MongoDB Atlas | M0 cluster, 512 MB |
| Google Gemini | Free tier of the Gemini API; Google sets the daily limit per model |
| Alpha Vantage | 25 requests a day; the app asks once and keeps the answer for 6 hours |
| Finnhub | Free key |
| Cloudinary | Free plan |
| Gmail | Your own account with an App Password |
| Vercel (optional, to put it online) | Hobby plan, for personal and non-commercial use |

## 6. Installation

You need [Node.js](https://nodejs.org) 20.19 or newer (22 LTS recommended) and [Git](https://git-scm.com).

```bash
git clone https://github.com/azhannazam/Pennywise.git
cd Pennywise
npm install
```

Copy `.env.example` to `.env` and fill it in. Every line in that file says where to get the value. To start and sign in you need at least `MONGODB_URI`, `NEXTAUTH_SECRET`, `NEXTAUTH_URL`, and either the email settings (to receive the sign-up code) or the Google settings:

| Setting | Needed for |
|---|---|
| `MONGODB_URI` | Everything. Create a free M0 cluster on MongoDB Atlas and copy its connection string. |
| `NEXTAUTH_SECRET`, `NEXTAUTH_URL` | Login. The secret is any long random string; `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"` prints one. |
| `EMAIL_USER`, `EMAIL_PASS` | The code that verifies a new account. Use a Gmail address and a Gmail App Password. |
| `GEMINI_API_KEY` | AI Feedback and the AI Chatbot. Create a free key at [Google AI Studio](https://aistudio.google.com/apikey). |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | "Continue with Google". |
| `CLOUDINARY_*` | Uploading a profile picture. |
| `ALPHAVANTAGE_API_KEY`, `FINNHUB_API_KEY` | Market movers and stock news. Without the Alpha Vantage key the market chart shows labelled sample data; without the Finnhub key no news is shown. |

Never commit `.env`; it is already in `.gitignore`.

Check that the AI key works:

```bash
npm run check:ai
```

It sends one short question to Gemini and explains what is wrong if the answer fails. It never prints the key.

If your database was used by an older version of Pennywise, run this once. It merges duplicate budget and stock records that older versions could create, and loses nothing:

```bash
npm run db:fix-duplicates -- --dry-run   # only shows what it would change
npm run db:fix-duplicates
```

## 7. Run it locally

```bash
npm run build
npm start
```

Open <http://localhost:3000>, choose **Get Started** and create an account. Enter the code from the email, then set your monthly salary in **My Profile**, create a few budgets in **My Budget** and add expenses in **My Expenses**. The dashboard and AI Feedback fill in from there.

<details>
<summary>For development</summary>

```bash
npm run dev
```

Changes to the code show in the browser straight away.

| Check | Command |
|---|---|
| Types | `npx tsc --noEmit` |
| Lint | `npm run lint` |
| Production build | `npm run build` |
| AI key | `npm run check:ai` |

To retrain the question classifier, install Python with pandas and scikit-learn and run `python classifier_training.py` inside `ml-model-training/`. Then run `python extract_model_params.py` and paste its output into the model section of `src/app/api/chatbot/route.ts`.

To put the app online, import the repository in [Vercel](https://vercel.com), add the same settings as in `.env`, and set `NEXTAUTH_URL` to the Vercel address. In MongoDB Atlas, allow access from anywhere (`0.0.0.0/0`), because Vercel has no fixed address. For Google sign-in, add `https://<your address>/api/auth/callback/google` as a redirect URI in Google Cloud.
</details>

## 8. Use it from a phone

Every page fits a phone screen: the menu moves behind the ☰ button, and wide tables scroll sideways.

- **Online:** after putting it on Vercel (see section 7), open the Vercel address on the phone.
- **In your own Wi-Fi:** find your computer's local IP address (`ipconfig` on Windows, `ipconfig getifaddr en0` on macOS). Set `NEXTAUTH_URL=http://<that address>:3000` in `.env`, then run `npm run build` and `npx next start -H 0.0.0.0`. Open `http://<that address>:3000` on the phone. Allow Node.js through the firewall if the page does not open. Google sign-in only works on `localhost` or a real web address, so use email and password here.

## 9. AI evaluation results

The question classifier, measured on 23 December 2026 with [`classifier_training.py`](ml-model-training/classifier_training.py) on [`200_User_Queries__Selected_Categories_.csv`](ml-model-training/200_User_Queries__Selected_Categories_.csv) (398 labelled questions, 3 categories, 20% kept for testing):

| Measure | Result |
|---|---|
| Accuracy on the test questions | 98.8% (79 of 80) |
| Precision / recall: Budget Creation | 0.96 / 1.00 |
| Precision / recall: Expense Inquiry | 1.00 / 0.96 |
| Precision / recall: Investment Advice | 1.00 / 1.00 |
| Accuracy with repeated questions removed | 95.3% (41 of 43) |
| The app's built-in copy against the Python model | Same category for 213 of 213 questions |

The data set contains only 213 different questions, and 38 of the 80 test questions also appear in the training part. That is why the second accuracy, measured after removing repeats, is the fairer figure. The questions were written for this project, so results on real users' questions may be lower.

The answers from Gemini were not scored. They depend on the model Google serves, and the chatbot marks its answers as generated by AI and for reference only.

## 10. Known limitations and future improvements

- **AI advice can be wrong.** Gemini may misread a figure or give generic advice. The totals shown by the app are exact; the AI text is not financial advice.
- **The free AI limit can run out.** When Google's free limit for the model is reached, AI Feedback and the chatbot say so and ask you to try again later. Another model can be set with `GEMINI_MODEL`.
- **Market data is delayed and limited.** The free Alpha Vantage plan allows 25 requests a day, so market movers are refreshed every 6 hours.
- The classifier knows three kinds of question and English only. Other questions still get an answer, with general instructions.
- The currency setting (US dollar, Malaysian ringgit and eight others) changes how amounts are shown; it does not convert amounts already entered. Stock prices are always in US dollars. There is no bank import, so expenses are entered by hand.
- The app has a dark theme only.
- Possible next steps: import of bank statements (CSV), currencies in the interface, a light theme, automated tests, and a larger, more varied question set for the classifier.

## Licence

[MIT](LICENSE). The data in the screenshots is sample data, and the survey files in `ml-model-training/` contain no respondents' names.
