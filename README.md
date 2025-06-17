# The Problem Prism Game

Игра для продуктовых дизайнеров, которая вызывает их думать на ходу, сотрудничать и быстро генерировать решения.

## 🎮 Описание игры

**The Problem Prism** — это увлекательная командная игра для 1-6 игроков, которая состоит из трех раундов:

1. **Round 1: Silent Ideation** (10 минут) - Индивидуальная генерация идей на основе секретных персон и ограничений
2. **Round 2: Perspective Share & Converge** (2 минуты на игрока) - Презентация лучших идей и раскрытие персон
3. **Round 3: Collaborative Concepting** (20 минут) - Совместное создание единого продуктового концепта

## 🚀 Быстрый старт

### Предварительные требования

- Node.js (версия 14 или выше)
- npm или yarn
- Firebase проект
- Gemini API ключ (опционально, для ИИ функций)

### Установка

1. Клонируйте репозиторий:
```bash
git clone https://github.com/DmitriyPolukhin/problem-prism-game.git
cd problem-prism-game
```

2. Установите зависимости:
```bash
npm install
```

3. Создайте `.env` файл на основе `.env.example`:
```bash
cp .env.example .env
```

4. Заполните `.env` файл своими конфигурациями:
```env
# Firebase Configuration
REACT_APP_FIREBASE_API_KEY=your_firebase_api_key
REACT_APP_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
REACT_APP_FIREBASE_PROJECT_ID=your_project_id
REACT_APP_FIREBASE_STORAGE_BUCKET=your_project.appspot.com
REACT_APP_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
REACT_APP_FIREBASE_APP_ID=your_app_id

# App Configuration
REACT_APP_APP_ID=problem-prism-production

# Gemini API Configuration (optional)
REACT_APP_GEMINI_API_KEY=your_gemini_api_key
```

5. Запустите проект локально:
```bash
npm start
```

## 🌍 Развертывание на GitHub Pages

1. Обновите `homepage` в `package.json`:
```json
"homepage": "https://ВАШ_ПОЛЬЗОВАТЕЛЬ.github.io/ИМЯ_РЕПОЗИТОРИЯ"
```

2. Разверните:
```bash
npm run deploy
```

## ⚙️ Настройка Firebase

1. Создайте проект в [Firebase Console](https://console.firebase.google.com/)
2. Включите:
   - Authentication (Anonymous authentication)
   - Firestore Database
3. Скопируйте конфигурацию веб-приложения в `.env`

## 🤖 Настройка Gemini API (опционально)

1. Перейдите в [Google AI Studio](https://aistudio.google.com/app/apikey)
2. Создайте API ключ
3. Добавьте его в `.env` как `REACT_APP_GEMINI_API_KEY`

**Примечание:** Без Gemini API функции "Expand Idea" и "Critique Concept" будут недоступны.

## 🎯 Как играть

1. **Создание игры:** Введите ваше имя и нажмите "Create New Game"
2. **Присоединение:** Другие игроки могут присоединиться по Game ID
3. **Старт:** Хост запускает игру когда все готовы
4. **Играйте:** Следуйте инструкциям для каждого раунда

## 🛠️ Технологии

- **Frontend:** React 19, Tailwind CSS
- **Backend:** Firebase (Firestore, Authentication)
- **AI:** Google Gemini API
- **Deployment:** GitHub Pages
- **Build:** Create React App

## 📝 Доступные скрипты

## Available Scripts

In the project directory, you can run:

### `npm start`

Runs the app in the development mode.\
Open [http://localhost:3000](http://localhost:3000) to view it in your browser.

The page will reload when you make changes.\
You may also see any lint errors in the console.

### `npm test`

Launches the test runner in the interactive watch mode.\
See the section about [running tests](https://facebook.github.io/create-react-app/docs/running-tests) for more information.

### `npm run build`

Builds the app for production to the `build` folder.\
It correctly bundles React in production mode and optimizes the build for the best performance.

The build is minified and the filenames include the hashes.\
Your app is ready to be deployed!

See the section about [deployment](https://facebook.github.io/create-react-app/docs/deployment) for more information.

### `npm run eject`

**Note: this is a one-way operation. Once you `eject`, you can't go back!**

If you aren't satisfied with the build tool and configuration choices, you can `eject` at any time. This command will remove the single build dependency from your project.

Instead, it will copy all the configuration files and the transitive dependencies (webpack, Babel, ESLint, etc) right into your project so you have full control over them. All of the commands except `eject` will still work, but they will point to the copied scripts so you can tweak them. At this point you're on your own.

You don't have to ever use `eject`. The curated feature set is suitable for small and middle deployments, and you shouldn't feel obligated to use this feature. However we understand that this tool wouldn't be useful if you couldn't customize it when you are ready for it.

## Learn More

You can learn more in the [Create React App documentation](https://facebook.github.io/create-react-app/docs/getting-started).

To learn React, check out the [React documentation](https://reactjs.org/).

### Code Splitting

This section has moved here: [https://facebook.github.io/create-react-app/docs/code-splitting](https://facebook.github.io/create-react-app/docs/code-splitting)

### Analyzing the Bundle Size

This section has moved here: [https://facebook.github.io/create-react-app/docs/analyzing-the-bundle-size](https://facebook.github.io/create-react-app/docs/analyzing-the-bundle-size)

### Making a Progressive Web App

This section has moved here: [https://facebook.github.io/create-react-app/docs/making-a-progressive-web-app](https://facebook.github.io/create-react-app/docs/making-a-progressive-web-app)

### Advanced Configuration

This section has moved here: [https://facebook.github.io/create-react-app/docs/advanced-configuration](https://facebook.github.io/create-react-app/docs/advanced-configuration)

### Deployment

This section has moved here: [https://facebook.github.io/create-react-app/docs/deployment](https://facebook.github.io/create-react-app/docs/deployment)

### `npm run build` fails to minify

This section has moved here: [https://facebook.github.io/create-react-app/docs/troubleshooting#npm-run-build-fails-to-minify](https://facebook.github.io/create-react-app/docs/troubleshooting#npm-run-build-fails-to-minify)
