<div align="center">

# SaifCord

### Неофициальная модификация клиента Discord с поддержкой арабского языка

**Независимый производный проект на основе Equicord и Vencord.**

[![License: GPL-3.0-or-later](https://img.shields.io/badge/License-GPL--3.0--or--later-blue.svg)](LICENSE)

</div>

## О проекте

SaifCord — проект, ориентированный на арабский интерфейс Discord, поддержку направления письма справа налево и настраиваемые плагины.

Проект находится в разработке. Наличие файлов в репозитории не означает, что все функции или установщик готовы к использованию.

## Сборка из исходного кода

Требования: Node.js 22 или новее, pnpm версии из package.json, Git.

~~~bash
git clone https://github.com/xxm-cmyk/SaifCord.git
cd SaifCord
pnpm install --frozen-lockfile
pnpm build
~~~

## Официальные выпуски

Готовые сборки публикуются на [GitHub Releases](https://github.com/xxm-cmyk/SaifCord/releases). Чтобы выпустить новую версию, обновите version в package.json, отправьте изменения в main и вручную запустите workflow **SaifCord Release** на ветке main в разделе Actions. Если страница Releases пуста, официальная сборка ещё не опубликована.

## Авторские права и лицензия

SaifCord является производным проектом. См. NOTICE.md для текущих правил атрибуции, TRADEMARK.md для политики бренда SaifCord, UPSTREAM_NOTICE.md и UPSTREAM_TRADEMARK.md для сохранённых уведомлений Esharq, LICENSE для GPL-3.0-or-later и PRIVACY_POLICY.md для сведений о конфиденциальности.

Основная кодовая база основана на [Equicord](https://github.com/Equicord/Equicord) и [Vencord](https://github.com/Vendicated/Vencord).

## Отказ от ответственности

SaifCord — неофициальная модификация клиента Discord, не связанная с Discord Inc. Модификации клиента противоречат Условиям использования Discord и могут привести к мерам в отношении аккаунта.