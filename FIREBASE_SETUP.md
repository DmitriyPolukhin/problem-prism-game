# Firebase Setup для Problem Prism Game

Этот документ содержит инструкции по настройке Firebase для игры Problem Prism.

## 🚀 Быстрая настройка Firebase

### 1. Создание проекта Firebase

1. Перейдите на [Firebase Console](https://console.firebase.google.com/)
2. Нажмите "Create a project" или "Создать проект"
3. Введите название проекта: `problem-prism-game`
4. Выберите настройки Google Analytics (можно отключить для простоты)
5. Нажмите "Create project"

### 2. Настройка Authentication

1. В левом меню выберите **Authentication**
2. Нажмите **Get started**
3. Перейдите на вкладку **Sign-in method**
4. Найдите **Anonymous** и нажмите на него
5. Переключите **Enable** в положение "Включено"
6. Нажмите **Save**

### 3. Настройка Firestore Database

1. В левом меню выберите **Firestore Database**
2. Нажмите **Create database**
3. Выберите **Start in production mode** (мы настроим правила позже)
4. Выберите регион (рекомендуется ближайший к вам)
5. Нажмите **Done**

### 4. Настройка правил безопасности Firestore

1. В Firestore Database перейдите на вкладку **Rules**
2. Замените содержимое на следующие правила:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Allow read/write access to game documents for authenticated users
    match /artifacts/{appId}/public/data/games/{gameId} {
      allow read, write: if request.auth != null;
    }
    
    // Deny all other access
    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```

3. Нажмите **Publish**

### 5. Получение конфигурации веб-приложения

1. В Firebase Console перейдите в **Project Settings** (шестеренка рядом с Project Overview)
2. Прокрутите вниз до раздела **Your apps**
3. Нажмите на иконку веб-приложения `</>`
4. Введите название приложения: `problem-prism-web`
5. **НЕ** включайте Firebase Hosting
6. Нажмите **Register app**
7. Скопируйте конфигурационный объект `firebaseConfig`

### 6. Обновление переменных окружения

Ваш файл `.env` должен содержать:

```env
# Firebase Configuration
REACT_APP_FIREBASE_API_KEY=your_api_key_here
REACT_APP_FIREBASE_AUTH_DOMAIN=your_project_id.firebaseapp.com
REACT_APP_FIREBASE_PROJECT_ID=your_project_id
REACT_APP_FIREBASE_STORAGE_BUCKET=your_project_id.appspot.com
REACT_APP_FIREBASE_MESSAGING_SENDER_ID=your_messaging_sender_id
REACT_APP_FIREBASE_APP_ID=your_app_id

# App Configuration
REACT_APP_APP_ID=problem-prism-production

# Gemini API Configuration (optional)
REACT_APP_GEMINI_API_KEY=your_gemini_api_key_here
```

## ✅ Проверка настройки

После настройки:

1. Запустите приложение локально: `npm start`
2. Попробуйте создать игру
3. Проверьте в Firebase Console → Firestore Database, что создались документы
4. Проверьте в Authentication, что создались анонимные пользователи

## 🔧 Troubleshooting

### Ошибка: "Firebase Auth not initialized"
- Проверьте правильность переменных окружения в `.env`
- Убедитесь, что все значения заполнены

### Ошибка: "Permission denied"
- Проверьте правила Firestore
- Убедитесь, что Anonymous authentication включен

### Игра не синхронизируется между игроками
- Проверьте правила Firestore
- Проверьте в Firebase Console, что документы создаются в правильном пути

## 🤖 Настройка Gemini API (опционально)

Для функций ИИ (Expand Idea, Critique Concept):

1. Перейдите на [Google AI Studio](https://aistudio.google.com/app/apikey)
2. Войдите с вашим Google аккаунтом
3. Нажмите **Create API Key**
4. Скопируйте ключ и добавьте в `.env` как `REACT_APP_GEMINI_API_KEY`

**Без Gemini API игра будет работать, но кнопки ИИ будут неактивны.**

