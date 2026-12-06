# Game Club

[English](#english) · [فارسی](#فارسی) · [Русский](#русский)

Created by [Alireza Faraji](https://www.linkedin.com/in/alireza-faraji-120385190/)

## English

Game Club is a self-hosted web app for managing gaming sessions, snack sales, waiting lists, bookings, payments, and reports. The interface supports English, Persian, and Russian. A fresh installation starts with 11 PS5 consoles, four PS4 consoles, and ten PCs. The owner can add more numbered stations of any type.

### Quick start

Start Docker Desktop in Linux container mode or use Docker Engine with Docker Compose. Clone the repository or extract the project ZIP. Run this command in the folder containing `compose.yaml`.

```sh
docker compose up -d
```

Docker downloads the Node.js base image when needed, builds the app image, and starts the container. Pulling the base image requires internet access. The entire app runs in a single container.

Open [http://127.0.0.1:3080](http://127.0.0.1:3080). On first launch, enter the venue name, choose the currency, and create the owner account. Add staff accounts under **Settings → Staff**. Usernames must be 3–30 characters long and can contain the letters A–Z, digits, periods, hyphens, and underscores. Passwords must be at least eight characters long.

If port 3080 is already in use, create a `.env` file next to `compose.yaml` and add `GAMENET_PORT=3081`. Run the same command and open the app on the new port.

### Daily use

1. In **Settings → Play rates**, set hourly rates for online and offline play. PS5 and PS4 each support one to four controllers, while each PC supports one player. Leave a rate blank to disable that option or enter zero for free play.
2. In **Settings → Snack items**, enter each item's name and unit price in the active currency.
3. Pick a station by number, choose online or offline play, and select the controller count for a console. You can add or remove snacks during play. Use manual entry when you already know the session length and end time.
4. Review the bill and record payment by cash, card terminal, or card transfer. Once the bill is settled, the station becomes available and you can print the receipt.
5. In **Reports**, the owner can filter by date range, station, and currency. Reports include play time, play and snack sales, payment methods, and receipts. Excel exports include every matching transaction, with sortable dates and times and session lengths in minutes.

Use the language picker at the top of the app to choose Persian, English, or Russian. The browser remembers the selection. Persian uses the Solar Hijri calendar for date filters and reports. English and Russian use the Gregorian calendar. Report labels and Excel exports follow the selected language. All report times are in Tehran time. The Persian interface and workbooks use B Nazanin when it is installed on the computer.

Under **Settings → Currency**, the owner can select toman, US dollar, Russian ruble, or euro. The selected currency applies to new sessions and stays the same when the interface language changes. Enter rates and snack prices separately for each currency. Active sessions and existing receipts retain their original currency. Reports and Excel exports show one currency at a time.

Use **Queue & bookings → Waiting list** to record customer contact details and the requested station type. Customers appear in arrival order. Mark them as seated or cancel the entry to remove it from the active queue.

Under **Queue & bookings → Bookings**, choose a station, date, start time, and duration. The default duration is 60 minutes and can be changed. Bookings for the same station cannot overlap. Start a session from its booking during the reserved time. Bookings and manual entries use the current language's calendar and Tehran time.

In **Settings → Stations**, the owner can add stations by type and number. New stations use the rates for their type. **Settings → Owner account** shows the owner's account details and password change form. The owner's name and username are reserved for that account.

To remove a station, select the trash icon next to its number in **Settings → Stations** and confirm. First end its active session and cancel any current or upcoming bookings. The station disappears from the dashboard, manual entry, and new bookings. Its past sessions and receipts stay available in reports and Excel exports. Add the same type and number again to bring the station back with its history.

Changing the play mode or controller count during a session closes the current segment and starts a new one at the applicable rate. Each started minute counts as a full minute. Each segment total is rounded to the nearest toman or hundredth of the selected currency. The app records each segment's rate and each snack's price when it is added to the order.

Record a partial payment and its method while the game continues. The remaining balance appears at checkout. The final receipt shows the play segments and recorded payments. Session reports use the session end time. Payment reports use the time of each payment. The Excel export puts them on separate sheets.

### Local maintenance

SQLite data lives in the `game-net_game-net-data` Docker volume. Use these commands to stop and start the app while preserving its data.

```sh
docker compose stop
docker compose up -d
```

After updating the source, run `docker compose up -d --build` to rebuild the app image. Accounts and records stay in the same Docker volume.

Use the commands below to save a consistent SQLite backup as `game-net-backup.sqlite` in the current folder.

```powershell
docker compose exec -T app node --input-type=module -e "import { DatabaseSync, backup } from 'node:sqlite'; const db = new DatabaseSync('/data/game-net.sqlite'); await backup(db, '/tmp/game-net-backup.sqlite'); db.close();"
docker compose cp app:/tmp/game-net-backup.sqlite ./game-net-backup.sqlite
```

### Project structure

- `server.mjs` contains the Node.js server, API, and SQLite storage logic.
- `public/` contains the web interface, translations, and shared calendar and currency utilities.
- `report-xlsx.mjs` generates Excel workbooks.
- `compose.yaml` and `Dockerfile` define how to build and run the container.

For development, run `npm run check` with Node.js 24 and npm to check JavaScript syntax.

## فارسی

<div dir="rtl" lang="fa">

### پنل مدیریت گیم‌نت

وب‌اپ مدیریت گیم‌نت برای ثبت زمان بازی، بوفه، صف، رزرو، تسویه و گزارش‌گیری. رابط به فارسی، انگلیسی و روسی در دسترس است. نصب اولیه شامل ۱۱ دستگاه PS5، چهار دستگاه PS4 و ده کامپیوتر است. مالک می‌تواند برای هر نوع، دستگاه شماره‌دار اضافه کند.

### راه‌اندازی

روی سیستم مقصد، Docker Desktop در حالت کانتینرهای لینوکس یا Docker Engine همراه افزونهٔ Compose را اجرا کنید. مخزن را کلون کنید یا فایل ZIP پروژه را باز کنید. در پوشه‌ای که فایل `compose.yaml` دارد این دستور را اجرا کنید.

```sh
docker compose up -d
```

Docker در اولین اجرا ایمیج پایهٔ Node.js را در صورت نیاز دریافت می‌کند، ایمیج برنامه را از همین پروژه می‌سازد و کانتینر را راه می‌اندازد. برای دریافت ایمیج پایه اینترنت لازم است. تمام اجزای برنامه در همین کانتینر اجرا می‌شوند.

برنامه در [http://127.0.0.1:3080](http://127.0.0.1:3080) باز می‌شود. در نصب تازه، نام گیم‌نت و واحد پول را انتخاب کنید و حساب مالک را بسازید. حساب‌های کارمندان را از «تنظیمات ← کارمندان» اضافه کنید. نام کاربری ۳ تا ۳۰ نویسه دارد و می‌تواند شامل حروف انگلیسی، عدد، نقطه، خط تیره یا زیرخط باشد. رمز ورود دست‌کم ۸ نویسه است.

اگر پورت ۳۰۸۰ اشغال است، در همین پوشه فایل `.env` بسازید و مقدار `GAMENET_PORT=3081` را در آن بگذارید. سپس همان دستور راه‌اندازی را اجرا کنید و برنامه را با پورت جدید باز کنید.

### استفادهٔ روزانه

1. در «تنظیمات ← تعرفه‌های بازی»، برای PS5 و PS4 نرخ ساعتی حالت آنلاین و آفلاین را برای ۱ تا ۴ دسته وارد کنید. هر کامپیوتر تک‌نفره است و دو نرخ ساعتی آنلاین و آفلاین دارد. خانهٔ خالی آن ترکیب را برای ثبت بازی غیرفعال می‌کند. صفر یک تعرفهٔ رایگان است.
2. در «تنظیمات ← اقلام بوفه»، نام و قیمت واحد هر کالا را با واحد پول فعلی ثبت کنید.
3. برای شروع بازی، دستگاه را با شماره و حالت بازی را از بین آنلاین و آفلاین انتخاب کنید. برای کنسول‌ها تعداد دسته را هم مشخص کنید. هنگام بازی می‌توانید اقلام بوفه را اضافه یا کم کنید. اگر مدت بازی را دارید، از «ثبت دستی بازی» استفاده کنید و مدت و زمان پایان را وارد کنید.
4. پیش‌فاکتور را بررسی و پرداخت نقدی، کارت‌خوان یا کارت‌به‌کارت را ثبت کنید. پس از پرداخت، دستگاه آزاد می‌شود و رسید قابل چاپ است.
5. مالک می‌تواند در «گزارش‌ها» بازهٔ زمانی، دستگاه و واحد پول را انتخاب کند و جمع زمان بازی، فروش بازی و بوفه، روش پرداخت و ریز رسیدها را ببیند. «خروجی Excel» همهٔ تراکنش‌های فیلترشده را در یک فایل .xlsx با تاریخ و ساعت قابل مرتب‌سازی و مدت بازی به دقیقه ذخیره می‌کند.

از منوی بالای صفحه می‌توانید بین فارسی، English و Русский انتخاب کنید. تنظیم زبان در مرورگر ذخیره می‌شود. در فارسی، انتخاب بازه، نمایش تاریخ‌های گزارش و قالب تاریخ Excel شمسی است. در انگلیسی و روسی، تاریخ‌ها میلادی هستند و برچسب‌های گزارش و فایل Excel به زبان انتخابی‌اند. همهٔ گزارش‌ها از ساعت تهران استفاده می‌کنند.

مالک در «تنظیمات ← واحد پول» می‌تواند تومان، دلار آمریکا، روبل روسیه یا یورو را انتخاب کند. تغییر زبان فقط روی نمایش اثر دارد. تغییر واحد پول برای بازی‌های جدید اعمال می‌شود. تعرفه‌ها و اقلام بوفه برای هر واحد جدا ذخیره می‌شوند و برای واحد جدید باید قیمت‌ها را وارد کنید. بازی‌های فعال، رسیدهای قبلی و داده‌های نسخه‌های پیش از این تنظیم، واحد اولیهٔ خود را حفظ می‌کنند. گزارش و Excel هر بار یک واحد پول را نمایش می‌دهند.

در «صف و رزرو ← صف انتظار» اطلاعات مشتری و نوع دستگاه درخواستی را ثبت کنید. نوبت‌ها به ترتیب ورود نمایش داده می‌شوند و با «پذیرش شد» یا «لغو نوبت» از صف فعال خارج می‌شوند.

در «صف و رزرو ← رزروها»، دستگاه، تاریخ، ساعت شروع و مدت را وارد کنید. مدت پیشنهادی ۶۰ دقیقه و قابل تغییر است. برای یک دستگاه، رزروهای هم‌زمان پذیرفته نمی‌شوند. در بازهٔ رزرو از «شروع رزرو» برای آغاز بازی استفاده کنید. انتخاب تاریخ در رزرو و ثبت دستی هم از تقویم زبان فعلی و ساعت تهران استفاده می‌کند.

در «تنظیمات ← دستگاه‌ها»، با انتخاب نوع و شماره می‌توانید دستگاه اضافه کنید. دستگاه جدید از تعرفهٔ نوع خودش استفاده می‌کند. در «تنظیمات ← حساب مالک»، مشخصات حساب مالک و فرم تغییر رمز در دسترس است. نام و نام کاربری مالک برای همین حساب رزرو هستند و فهرست «کارمندان» حساب‌های کارمندی را نشان می‌دهد.

برای حذف دستگاه، در «تنظیمات ← دستگاه‌ها» روی آیکون سطل زباله کنار شمارهٔ آن بزنید و تأیید کنید. ابتدا بازی فعال دستگاه را ببندید و رزروهای جاری یا آیندهٔ آن را لغو کنید. دستگاه از داشبورد، ثبت دستی و رزرو جدید خارج می‌شود. بازی‌های قبلی و رسیدهای آن در گزارش و خروجی Excel در دسترس می‌مانند. با افزودن دوبارهٔ همان نوع و شماره، دستگاه با سوابقش به فهرست برمی‌گردد.

رابط و فایل Excel فارسی از قلم B Nazanin نصب‌شده روی کامپیوتر استفاده می‌کنند.

در پنجرهٔ بازی فعال، تغییر حالت یا تعداد دسته بخش قبلی را می‌بندد و بخش بعدی را با تعرفهٔ جدید شروع می‌کند. در هر بخش، هر دقیقهٔ شروع‌شده یک دقیقه حساب می‌شود و مبلغ به نزدیک‌ترین تومان یا صدم واحد پول گرد می‌شود. برنامه تعرفهٔ هر بخش و قیمت کالا را هنگام افزودن به سفارش ذخیره می‌کند.

با «ثبت پرداخت بخشی» هر مبلغ و روش پرداخت را وارد کنید. بازی ادامه دارد و در تسویهٔ نهایی ماندهٔ حساب نمایش داده می‌شود. رسید نهایی بخش‌های بازی و پرداخت‌های ثبت‌شده را نشان می‌دهد. گزارش بازی‌ها بر اساس زمان پایان بازی است و ریز دریافت‌ها بر اساس زمان ثبت هر پرداخت. هر دو در خروجی Excel برگهٔ جداگانه دارند.

### نگهداری محلی

برنامه اطلاعات را در پایگاه‌دادهٔ SQLite در حجم Docker به نام `game-net_game-net-data` ذخیره می‌کند. سورس پروژه و داده‌های هر گیم‌نت جداگانه نگهداری می‌شوند. برای توقف و راه‌اندازی دوباره با حفظ اطلاعات می‌توانید از این دستورها استفاده کنید.

```sh
docker compose stop
docker compose up -d
```

پس از دریافت نسخه‌ای تازه از سورس، با `docker compose up -d --build` ایمیج برنامه را دوباره بسازید. حساب‌ها و سوابق در همان حجم Docker می‌مانند.

برای گرفتن نسخهٔ پشتیبان سازگار از فایل پایگاه‌داده، این دستور را اجرا کنید. فایل `game-net-backup.sqlite` در پوشهٔ فعلی ذخیره می‌شود.

```powershell
docker compose exec -T app node --input-type=module -e "import { DatabaseSync, backup } from 'node:sqlite'; const db = new DatabaseSync('/data/game-net.sqlite'); await backup(db, '/tmp/game-net-backup.sqlite'); db.close();"
docker compose cp app:/tmp/game-net-backup.sqlite ./game-net-backup.sqlite
```

### ساختار پروژه

- `server.mjs` سرور، API و ذخیره‌سازی SQLite
- `public/` رابط وب، ترجمه‌ها و توابع مشترک تقویم و واحد پول
- `report-xlsx.mjs` ساخت فایل Excel
- `compose.yaml` و `Dockerfile` ساخت و راه‌اندازی کانتینر

برای بررسی نحو فایل‌های JavaScript در محیط توسعه با Node.js 24 و npm، دستور `npm run check` را اجرا کنید.

</div>

## Русский

Game Club — веб-приложение для управления игровым клубом на собственном компьютере или сервере. Оно помогает учитывать игровые сеансы, продажи буфета, очередь, бронирования и оплату. Интерфейс доступен на русском, английском и персидском языках. При первой установке в списке уже есть 11 консолей PS5, четыре PS4 и десять компьютеров. Владелец может добавлять устройства с собственными номерами.

### Быстрый запуск

Запустите Docker Desktop в режиме контейнеров Linux или используйте Docker Engine с Docker Compose. Клонируйте репозиторий или распакуйте ZIP-архив проекта. Выполните команду в каталоге с файлом `compose.yaml`.

```sh
docker compose up -d
```

Docker при необходимости скачает базовый образ Node.js, соберёт образ приложения и запустит контейнер. Для загрузки базового образа требуется интернет. Всё приложение работает в одном контейнере.

Откройте [http://127.0.0.1:3080](http://127.0.0.1:3080). При первом запуске укажите название клуба, выберите валюту и создайте учётную запись владельца. Сотрудников можно добавить в разделе **Настройки → Сотрудники**. Имя пользователя должно содержать от 3 до 30 символов. Допустимы буквы A–Z, цифры, точки, дефисы и знаки подчёркивания. Минимальная длина пароля составляет восемь символов.

Если порт 3080 занят, создайте рядом с `compose.yaml` файл `.env` и добавьте строку `GAMENET_PORT=3081`. Выполните ту же команду и откройте приложение на новом порту.

### Работа с приложением

1. В разделе **Настройки → Тарифы** укажите почасовые тарифы для онлайн- и офлайн-игры. Для PS5 и PS4 можно задать цены для одного, двух, трёх и четырёх геймпадов. На каждом компьютере играет один человек. Пустое поле отключает тариф, а ноль обозначает бесплатную игру.
2. В разделе **Настройки → Товары буфета** укажите название и цену за единицу каждого товара в выбранной валюте.
3. Выберите устройство по номеру, укажите режим и количество геймпадов для консоли. Товары можно добавлять или убирать во время игры. Если длительность и время окончания сеанса уже известны, внесите их вручную.
4. Проверьте сумму счёта и укажите способ оплаты — наличными, через терминал или переводом с карты на карту. После расчёта устройство освобождается, а чек можно распечатать.
5. В разделе **Отчёты** владелец может выбрать период, устройство и валюту. В отчётах отображаются игровое время, выручка от игр и буфета, способы оплаты и чеки. В Excel выгружаются все операции по выбранным фильтрам. Даты и время можно сортировать, а длительность указана в минутах.

Язык выбирается в верхней части страницы и сохраняется в браузере. В персидском интерфейсе фильтры по датам и отчёты используют календарь солнечной хиджры. Русская и английская версии используют григорианский календарь. Подписи отчётов и файлов Excel зависят от выбранного языка. Время в отчётах указано по Тегерану. Персидский интерфейс и файлы Excel используют шрифт B Nazanin, если он установлен на компьютере.

В разделе **Настройки → Валюта** владелец может выбрать туман, доллар США, российский рубль или евро. Валюта применяется к новым сеансам и сохраняется при смене языка. Для каждой валюты отдельно задаются тарифы и цены буфета. Активные сеансы и прежние чеки сохраняют свою валюту. Каждый отчёт и файл Excel содержит суммы в одной валюте.

В разделе **Очередь и бронь → Очередь** можно записать контактные данные клиента и нужный тип устройства. Клиенты отображаются в порядке поступления. После посадки клиента или отмены его запись исчезает из активной очереди.

В разделе **Очередь и бронь → Бронирования** укажите устройство, дату, время начала и длительность. По умолчанию бронирование длится 60 минут. Длительность можно изменить. Бронирования одного устройства не могут пересекаться. В течение забронированного времени сеанс можно запустить из записи бронирования. Бронирования и сеансы, внесённые вручную, используют календарь текущего языка и время Тегерана.

В разделе **Настройки → Устройства** владелец может добавлять устройства по типу и номеру. Новые устройства используют тарифы своего типа. В разделе **Настройки → Учётная запись владельца** доступны данные владельца и форма смены пароля. Имя владельца и его имя пользователя зарезервированы за этой учётной записью.

Чтобы удалить устройство, нажмите значок корзины рядом с его номером в разделе **Настройки → Устройства** и подтвердите действие. Сначала завершите активный сеанс и отмените текущие и будущие бронирования устройства. Устройство исчезнет с панели, из ручного ввода и из списка для новых бронирований. Прежние сеансы и чеки останутся в отчётах и выгрузках Excel. Чтобы вернуть устройство вместе с его историей, добавьте его снова с тем же типом и номером.

При смене режима игры или количества геймпадов текущий отрезок сеанса закрывается и начинается новый по соответствующему тарифу. Каждая начатая минута считается полной. Итог по отрезку округляется до ближайшего тумана или сотой доли выбранной валюты. Тариф сохраняется для каждого отрезка, а цена товара фиксируется при добавлении в заказ.

Частичную оплату и её способ можно зафиксировать, пока игра продолжается. При окончательном расчёте приложение показывает остаток к оплате. В чеке отражены отрезки игры и платежи. Отчёт по играм учитывает время завершения сеанса, а отчёт по поступлениям — время каждого платежа. В Excel эти отчёты размещены на отдельных листах.

### Обслуживание

База данных SQLite хранится в томе Docker `game-net_game-net-data`. Чтобы остановить и снова запустить приложение с сохранением данных, выполните команды ниже.

```sh
docker compose stop
docker compose up -d
```

После обновления исходного кода выполните `docker compose up -d --build`. Команда пересоберёт образ приложения. Учётные записи и история останутся в том же томе Docker.

Эти команды создают согласованную резервную копию базы SQLite и сохраняют её в текущем каталоге как `game-net-backup.sqlite`.

```powershell
docker compose exec -T app node --input-type=module -e "import { DatabaseSync, backup } from 'node:sqlite'; const db = new DatabaseSync('/data/game-net.sqlite'); await backup(db, '/tmp/game-net-backup.sqlite'); db.close();"
docker compose cp app:/tmp/game-net-backup.sqlite ./game-net-backup.sqlite
```

### Структура проекта

- `server.mjs` содержит сервер Node.js, API и код работы с SQLite.
- `public/` содержит веб-интерфейс, переводы и общие функции работы с календарями и валютами.
- `report-xlsx.mjs` формирует файлы Excel.
- `compose.yaml` и `Dockerfile` определяют сборку и запуск контейнера.

Для проверки синтаксиса JavaScript выполните `npm run check` в среде разработки с Node.js 24 и npm.
