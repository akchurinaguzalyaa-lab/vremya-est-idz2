# Как опубликовать ИДЗ2

## Если Git-репозитория ИДЗ1 ещё нет

Архив содержит настоящую локальную папку `.git` с импортом присланной версии и последовательными коммитами доработок. Коммиты сделаны при подготовке проекта, автор `Project preparation` (технический адрес example.invalid), не задним числом. Не загружайте файлы вручную через Upload files: это потеряет историю.

1. Распакуйте ZIP, откройте папку `vremya-est-idz2` в VS Code. Terminal → New Terminal.
2. Выполните `git log --oneline` и `npm ci`, затем `npm test`. Для локального просмотра `npm run dev`, открыть http://localhost:5173, остановить Ctrl+C.
3. На https://github.com/new создайте публичный репозиторий `vremya-est` **без** README, .gitignore и license (пустой).
4. На GitHub в Settings → Pages → Build and deployment → Source выберите GitHub Actions. Если пункта ещё нет в пустом репозитории, сделайте push и затем настройте Pages; первый запуск можно повторить.
5. В терминале (замените USERNAME на свой логин):

```sh
git remote add origin https://github.com/USERNAME/vremya-est.git
git push -u origin main
```

Git может открыть вход в браузере. Не отправляйте токены в чат или исходники. Если не получается, можно использовать GitHub Desktop → File → Add local repository → выбрать папку, затем Publish repository (снять Keep this code private), вместо создания пустого репозитория вручную.

6. Settings → Pages → Source: GitHub Actions. Actions → Test and deploy → открыть запуск. При необходимости Run workflow / Re-run all jobs. Должны пройти test, deploy и smoke-public. Откройте опубликованную ссылку в Settings → Pages, затем выполните SUBMISSION.md.

## Если репозиторий ИДЗ1 уже есть

Не заменяйте его `.git` и не делайте force push. Клонируйте свой существующий репозиторий, перенесите изменения из этой папки (включая `.github`, но НЕ `.git`), проверьте diff, закоммитьте осмысленные группы изменений и отправьте в main. При необходимости согласуйте ветку с workflow. Настройте Pages как выше. Сохраните существующую историю.

## Ссылки для сдачи

- Settings → Pages → Visit site (HTTPS)
- Главная страница публичного репозитория
- Actions → конкретный успешный запуск Test and deploy (URL .../actions/runs/число)

Если тест упал — открыть красный шаг, сохранить текст ошибки; исправить и запустить снова. Если до дедлайна не удалось, задание разрешает приложить ссылку на неуспешный запуск и указать, что не работает. Не утверждайте, что тесты прошли, если они не прошли.
