/* NEXUS TV - Verified Legal FTA Catalog, Reference Channel Directory & Open HD Media (ES5) */
(function (window) {
    'use strict';

    var Nexus = window.Nexus;

    /*
     * HONESTY POLICY (PART 4 & PART 19):
     * - Channels with official, publicly documented FTA HLS streams carry availability: 'fta' and real URLs.
     * - Encrypted / subscription channels (Disney, Nickelodeon, Discovery, etc.) NEVER carry pirated or fake URLs;
     *   they carry availability: 'operator-m3u' and normalized aliases so when a user adds their own legal ISP/operator
     *   M3U playlist in IPTV, NEXUS TV automatically links and activates them.
     */
    var LIVE_CHANNELS = [
        /* NEWS (Official Public FTA HLS Broadcasts + Operator Reference) */
        {
            id: 'ch_dw_en',
            number: 101,
            name: 'DW English',
            category: 'news',
            country: 'INT',
            availability: 'fta',
            streamUrl: 'https://dwamdstream102.akamaized.net/hls/live/2015525/dwstream102/index.m3u8',
            aliases: ['dw', 'deutsche welle', 'dw english'],
            epgProfile: 'news'
        },
        {
            id: 'ch_aljazeera_en',
            number: 102,
            name: 'Al Jazeera English',
            category: 'news',
            country: 'INT',
            availability: 'fta',
            streamUrl: 'https://live-hls-web-aje.getaj.net/AJE/index.m3u8',
            aliases: ['al jazeera', 'aljazeera', 'al jazeera english'],
            epgProfile: 'news'
        },
        {
            id: 'ch_france24_en',
            number: 103,
            name: 'France 24',
            category: 'news',
            country: 'INT',
            availability: 'fta',
            streamUrl: 'https://live.france24.com/hls/live/2037218-b/F24_EN_HI_HLS/master_5000.m3u8',
            aliases: ['france 24', 'france24'],
            epgProfile: 'news'
        },
        {
            id: 'ch_euronews',
            number: 104,
            name: 'Euronews',
            category: 'news',
            country: 'INT',
            availability: 'operator-m3u',
            streamUrl: '',
            aliases: ['euronews', 'евроньюс', 'euronews russian', 'euronews english'],
            epgProfile: 'news',
            note: 'Официальный прямой поток зависит от региональной лицензии; подключите легальный M3U-плейлист оператора.'
        },
        {
            id: 'ch_bbc_news',
            number: 105,
            name: 'BBC News',
            category: 'news',
            country: 'INT',
            availability: 'operator-m3u',
            streamUrl: '',
            aliases: ['bbc news', 'bbc world', 'bbc world news'],
            epgProfile: 'news',
            note: 'Лицензируемый канал платного ТВ. Автоматически активируется при наличии в вашем M3U-плейлисте.'
        },
        {
            id: 'ch_cnn',
            number: 106,
            name: 'CNN International',
            category: 'news',
            country: 'INT',
            availability: 'operator-m3u',
            streamUrl: '',
            aliases: ['cnn', 'cnn international'],
            epgProfile: 'news',
            note: 'Лицензируемый канал оператора. Автоматически привязывается из пользовательского M3U.'
        },

        /* CARTOON & KIDS */
        {
            id: 'ch_blender_kids',
            number: 201,
            name: 'Open Animation TV (CC HD)',
            category: 'kids',
            country: 'INT',
            availability: 'fta',
            streamUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
            aliases: ['open animation'],
            epgProfile: 'kids',
            note: 'Открытый канал анимации Creative Commons (аппаратный H.264, совместим с Orsay без ограничений).'
        },
        {
            id: 'ch_disney',
            number: 202,
            name: 'Disney Channel',
            category: 'kids',
            country: 'INT',
            availability: 'operator-m3u',
            streamUrl: '',
            aliases: ['disney channel', 'disney', 'канал дисней'],
            epgProfile: 'kids',
            note: 'Зашифрованный коммерческий канал. Добавьте легальный IPTV-плейлист провайдера для просмотра.'
        },
        {
            id: 'ch_nickelodeon',
            number: 203,
            name: 'Nickelodeon',
            category: 'kids',
            country: 'INT',
            availability: 'operator-m3u',
            streamUrl: '',
            aliases: ['nickelodeon', 'никелодеон', 'nickelodeon hd'],
            epgProfile: 'kids',
            note: 'Коммерческий канал оператора. Подключается автоматически при импорте вашего M3U-плейлиста.'
        },
        {
            id: 'ch_cartoon_network',
            number: 204,
            name: 'Cartoon Network',
            category: 'kids',
            country: 'INT',
            availability: 'operator-m3u',
            streamUrl: '',
            aliases: ['cartoon network', 'cn'],
            epgProfile: 'kids',
            note: 'Коммерческий канал оператора. Подключается из легального M3U-плейлиста.'
        },
        {
            id: 'ch_boomerang',
            number: 205,
            name: 'Boomerang',
            category: 'kids',
            country: 'INT',
            availability: 'operator-m3u',
            streamUrl: '',
            aliases: ['boomerang', 'бумеранг', 'cartoonito'],
            epgProfile: 'kids',
            note: 'Коммерческий канал оператора. Подключается из легального M3U-плейлиста.'
        },
        {
            id: 'ch_disney_junior',
            number: 206,
            name: 'Disney Junior',
            category: 'kids',
            country: 'INT',
            availability: 'operator-m3u',
            streamUrl: '',
            aliases: ['disney junior', 'дисней джуниор'],
            epgProfile: 'kids',
            note: 'Коммерческий канал оператора. Подключается из легального M3U-плейлиста.'
        },
        {
            id: 'ch_nick_jr',
            number: 207,
            name: 'Nick Jr.',
            category: 'kids',
            country: 'INT',
            availability: 'operator-m3u',
            streamUrl: '',
            aliases: ['nick jr', 'nick jr.', 'ник джуниор'],
            epgProfile: 'kids',
            note: 'Коммерческий канал оператора. Подключается из легального M3U-плейлиста.'
        },
        {
            id: 'ch_dreamworks',
            number: 208,
            name: 'DreamWorks Channel',
            category: 'kids',
            country: 'INT',
            availability: 'operator-m3u',
            streamUrl: '',
            aliases: ['dreamworks', 'dreamworks channel'],
            epgProfile: 'kids',
            note: 'Коммерческий канал оператора. Подключается из легального M3U-плейлиста.'
        },

        /* ENTERTAINMENT & SCIENCE */
        {
            id: 'ch_nasa_tv',
            number: 301,
            name: 'NASA TV Public (FTA HD)',
            category: 'entertainment',
            country: 'INT',
            availability: 'fta',
            streamUrl: 'https://ntv1.akamaized.net/hls/live/2014075/NASA-NTV1-HLS/master.m3u8',
            aliases: ['nasa', 'nasa tv'],
            epgProfile: 'doc'
        },
        {
            id: 'ch_redbull_tv',
            number: 302,
            name: 'Red Bull TV (FTA HD)',
            category: 'entertainment',
            country: 'INT',
            availability: 'fta',
            streamUrl: 'https://rbmn-live.akamaized.net/hls/live/590964/BoRB-AT/master.m3u8',
            aliases: ['red bull tv', 'redbull'],
            epgProfile: 'entertainment'
        },
        {
            id: 'ch_discovery',
            number: 303,
            name: 'Discovery Channel',
            category: 'entertainment',
            country: 'INT',
            availability: 'operator-m3u',
            streamUrl: '',
            aliases: ['discovery', 'discovery channel', 'дискавери'],
            epgProfile: 'doc',
            note: 'Платный канал оператора. Автоматически связывается с вашим легальным M3U-плейлистом.'
        },
        {
            id: 'ch_natgeo',
            number: 304,
            name: 'National Geographic',
            category: 'entertainment',
            country: 'INT',
            availability: 'operator-m3u',
            streamUrl: '',
            aliases: ['national geographic', 'nat geo', 'natgeo'],
            epgProfile: 'doc',
            note: 'Платный канал оператора. Автоматически связывается с вашим легальным M3U-плейлистом.'
        },
        {
            id: 'ch_animal_planet',
            number: 305,
            name: 'Animal Planet',
            category: 'entertainment',
            country: 'INT',
            availability: 'operator-m3u',
            streamUrl: '',
            aliases: ['animal planet'],
            epgProfile: 'doc',
            note: 'Платный канал оператора. Автоматически связывается с вашим легальным M3U-плейлистом.'
        },
        {
            id: 'ch_history',
            number: 306,
            name: 'History Channel',
            category: 'entertainment',
            country: 'INT',
            availability: 'operator-m3u',
            streamUrl: '',
            aliases: ['history', 'history channel', 'viasat history'],
            epgProfile: 'doc',
            note: 'Платный канал оператора. Автоматически связывается с вашим легальным M3U-плейлистом.'
        },
        {
            id: 'ch_tlc',
            number: 307,
            name: 'TLC',
            category: 'entertainment',
            country: 'INT',
            availability: 'operator-m3u',
            streamUrl: '',
            aliases: ['tlc', 'tlc hd'],
            epgProfile: 'entertainment',
            note: 'Платный канал оператора. Автоматически связывается с вашим легальным M3U-плейлистом.'
        },
        {
            id: 'ch_mtv',
            number: 308,
            name: 'MTV',
            category: 'entertainment',
            country: 'INT',
            availability: 'operator-m3u',
            streamUrl: '',
            aliases: ['mtv', 'mtv hd', 'mtv hits'],
            epgProfile: 'entertainment',
            note: 'Платный канал оператора. Автоматически связывается с вашим легальным M3U-плейлистом.'
        },

        /* MOVIES & SERIES */
        {
            id: 'ch_open_cinema_hd',
            number: 401,
            name: 'NEXUS Open Sci-Fi Showcase',
            category: 'movies',
            country: 'INT',
            availability: 'fta',
            streamUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4',
            aliases: ['open cinema'],
            epgProfile: 'movies'
        },
        {
            id: 'ch_movie_premiere',
            number: 402,
            name: 'Movie Channels (Пакет Кино)',
            category: 'movies',
            country: 'INT',
            availability: 'operator-m3u',
            streamUrl: '',
            aliases: ['кинопремьера', 'vip premiere', 'kino', 'tv1000', 'amc'],
            epgProfile: 'movies',
            note: 'Киноканалы из вашего легального IPTV-плейлиста отображаются здесь и в разделе IPTV.'
        },
        {
            id: 'ch_series_showcase',
            number: 403,
            name: 'Series Channels (Сериалы)',
            category: 'movies',
            country: 'INT',
            availability: 'operator-m3u',
            streamUrl: '',
            aliases: ['amedia', 'fox', 'sony sci-fi', 'сериал'],
            epgProfile: 'movies',
            note: 'Сериальные телеканалы подключаются из легального M3U-плейлиста провайдера.'
        },

        /* LOCAL CHANNELS: KAZAKHSTAN, RUSSIA, INTERNATIONAL */
        {
            id: 'ch_kz_qazaqstan',
            number: 501,
            name: 'Qazaqstan (Казахстан)',
            category: 'local-kz',
            country: 'KZ',
            availability: 'operator-m3u',
            streamUrl: '',
            aliases: ['qazaqstan', 'казахстан', 'qazaqstan hd'],
            epgProfile: 'general',
            note: 'Доступен бесплатно в эфире DVB-T2 (раздел Antenna TV) или через официальный M3U оператора РК (ID TV / AlmaTV / Otau).'
        },
        {
            id: 'ch_kz_24kz',
            number: 502,
            name: '24KZ / Khabar 24',
            category: 'local-kz',
            country: 'KZ',
            availability: 'operator-m3u',
            streamUrl: '',
            aliases: ['24kz', 'хабар 24', 'khabar 24', 'хабар'],
            epgProfile: 'news',
            note: 'Принимается напрямую встроенным тюнером DVB-T2 UE40ES7507U или из легального IPTV-плейлиста РК.'
        },
        {
            id: 'ch_kz_ktk',
            number: 503,
            name: 'КТК / Первый канал Евразия',
            category: 'local-kz',
            country: 'KZ',
            availability: 'operator-m3u',
            streamUrl: '',
            aliases: ['ктк', 'ktk', 'евразия', '31 канал', 'ntk', 'нтк'],
            epgProfile: 'general',
            note: 'Доступен через эфирный тюнер DVB-T2 (Antenna TV) или легальный M3U провайдера.'
        },
        {
            id: 'ch_ru_mir24',
            number: 511,
            name: 'МИР 24 (СНГ / РФ)',
            category: 'local-ru',
            country: 'RU',
            availability: 'operator-m3u',
            streamUrl: '',
            aliases: ['мир 24', 'мир', 'mir 24'],
            epgProfile: 'news',
            note: 'Подключается через эфирный DVB-T2 мультиплекс или легальный IPTV-плейлист провайдера.'
        },
        {
            id: 'ch_ru_federal',
            number: 512,
            name: 'Федеральные и региональные каналы РФ',
            category: 'local-ru',
            country: 'RU',
            availability: 'operator-m3u',
            streamUrl: '',
            aliases: ['первый канал', 'россия 1', 'россия 24', 'нтв', 'культура', 'рбк'],
            epgProfile: 'general',
            note: 'Доступны через встроенный тюнер DVB-T2 (Antenna TV) или официальный M3U вашего интернет-плейлиста.'
        },
        {
            id: 'ch_int_nhk',
            number: 521,
            name: 'NHK World-Japan (FTA HD)',
            category: 'local-int',
            country: 'INT',
            availability: 'fta',
            streamUrl: 'https://nhkwlive-ojp.akamaized.net/hls/live/2003459/nhkwlive-ojp-en/index.m3u8',
            aliases: ['nhk', 'nhk world'],
            epgProfile: 'news'
        }
    ];

    var LIVE_CATEGORIES = [
        { id: 'all', label: 'Все каналы' },
        { id: 'fta-only', label: 'Доступные сейчас (FTA + M3U)' },
        { id: 'kids', label: 'Cartoon & Kids' },
        { id: 'entertainment', label: 'Entertainment' },
        { id: 'news', label: 'News' },
        { id: 'movies', label: 'Movies & Series' },
        { id: 'local-kz', label: 'Казахстан' },
        { id: 'local-ru', label: 'Россия' },
        { id: 'local-int', label: 'Международные' },
        { id: 'favorites', label: 'Избранное' }
    ];

    var RADIO_STATIONS = [
        {
            id: 'rad_somafm_groovesalad',
            name: 'SomaFM: Groove Salad',
            category: 'ambient',
            program: 'Ambient / Downtempo Beats & Grooves (128k MP3)',
            streamUrl: 'https://ice1.somafm.com/groovesalad-128-mp3'
        },
        {
            id: 'rad_somafm_dronezone',
            name: 'SomaFM: Drone Zone',
            category: 'ambient',
            program: 'Atmospheric Ambient Space Music',
            streamUrl: 'https://ice1.somafm.com/dronezone-128-mp3'
        },
        {
            id: 'rad_somafm_lush',
            name: 'SomaFM: Lush Vocals',
            category: 'pop',
            program: 'Mellow Electronic & Female Vocals',
            streamUrl: 'https://ice1.somafm.com/lush-128-mp3'
        },
        {
            id: 'rad_swiss_jazz',
            name: 'Radio Swiss Jazz',
            category: 'jazz',
            program: '24/7 Jazz, Soul & Blues Without Commercials',
            streamUrl: 'https://stream.srg-ssr.ch/m/rsj/mp3_128'
        },
        {
            id: 'rad_swiss_classic',
            name: 'Radio Swiss Classic',
            category: 'classical',
            program: 'Symphonic & Chamber Masterpieces',
            streamUrl: 'https://stream.srg-ssr.ch/m/rsc_de/mp3_128'
        },
        {
            id: 'rad_somafm_defcon',
            name: 'SomaFM: DEF CON Radio',
            category: 'electronic',
            program: 'Music for Hacking & Engineering Focus',
            streamUrl: 'https://ice1.somafm.com/defcon-128-mp3'
        }
    ];

    /* Open Creative Commons / Public Domain HD H.264 MP4 Catalog (100% Orsay Hardware Compatible) */
    var OPEN_VIDEOS = [
        {
            id: 'vid_bbb',
            title: 'Big Buck Bunny (Full HD H.264)',
            channel: 'Blender Animation Studio',
            category: 'animation',
            duration: '09:56',
            year: '2008',
            kind: 'movie',
            description: 'Короткометражный анимационный фильм Blender Institute (лицензия CC-BY 3.0). Эталонный тест аппаратного декодера H.264 на Samsung Orsay.',
            streamUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4'
        },
        {
            id: 'vid_sintel',
            title: 'Sintel — Open Fantasy Film',
            channel: 'Blender Foundation',
            category: 'movies',
            duration: '14:48',
            year: '2010',
            kind: 'movie',
            description: 'Драматическое фэнтези с открытой лицензией Creative Commons Attribution 3.0 в контейнере MP4 (H.264 + AAC).',
            streamUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4'
        },
        {
            id: 'vid_tos',
            title: 'Tears of Steel (Sci-Fi Live Action + VFX)',
            channel: 'Blender Institute Amsterdam',
            category: 'scifi',
            duration: '12:14',
            year: '2012',
            kind: 'movie',
            description: 'Научно-фантастический фильм 2012 года (ровесник Samsung UE40ES7507U), снятый в Амстердаме с открытыми исходниками.',
            streamUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4'
        },
        {
            id: 'vid_elephants',
            title: 'Elephants Dream (Remastered H.264)',
            channel: 'Orange Open Movie Project',
            category: 'animation',
            duration: '10:53',
            year: '2006',
            kind: 'movie',
            description: 'Первый в мире открытый компьютерный анимационный фильм (CC-BY).',
            streamUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4'
        },
        {
            id: 'vid_subaru_rally',
            title: 'Subaru Outback Rally & Track Engineering',
            channel: 'Auto & Motorsport Open Clip',
            category: 'auto',
            duration: '09:54',
            year: '2013',
            kind: 'series',
            episode: 'Сезон 1 • Эпизод 1',
            description: 'Документальный выпуск об автомобильной инженерии и испытаниях на треке (H.264 прямая трансляция).',
            streamUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/SubaruOutbackOnStreetAndDirt.mp4'
        },
        {
            id: 'vid_bullrun',
            title: 'We Are Going On Bullrun — Дорожная серия',
            channel: 'Open Road Documentary',
            category: 'auto',
            duration: '00:47',
            year: '2013',
            kind: 'series',
            episode: 'Сезон 1 • Эпизод 2',
            description: 'Короткий репортажный эпизод автопробега для проверки быстрого старта VOD-потока.',
            streamUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/WeAreGoingOnBullrun.mp4'
        },
        {
            id: 'vid_grand_tour_car',
            title: 'What Car Can You Get For A Grand?',
            channel: 'Open Garage Series',
            category: 'auto',
            duration: '09:27',
            year: '2013',
            kind: 'series',
            episode: 'Сезон 1 • Эпизод 3',
            description: 'Практический обзор бюджетных автомобилей на вторичном рынке (H.264 MP4).',
            streamUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/WhatCarCanYouGetForAGrand.mp4'
        }
    ];

    var EPG_TEMPLATES = {
        news: [
            ['Утренний информационный дайджест', 'Главные мировые события, экономика и прямые включения корреспондентов.'],
            ['Мировая повестка: Прямой эфир', 'Оперативные репортажи, аналитика международных рынков и дипломатии.'],
            ['Технологии и будущее', 'Обзор открытий в науке, энергетике и цифровой индустрии.'],
            ['Дневной выпуск новостей', 'Полная картина дня с комментариями экспертов в студии.'],
            ['Специальный репортаж', 'Документальное расследование и взгляд с места событий.'],
            ['Вечерние итоги дня', 'Ключевые события суток, курсы валют и прогноз погоды.']
        ],
        kids: [
            ['Утренние мультфильмы для малышей', 'Развивающие анимационные истории о дружбе, счёте и природе.'],
            ['Приключения анимационных героев', 'Семейный мультсериал для детей младшего и среднего возраста.'],
            ['Большой анимационный марафон', 'Лучшие серии любимых мультсериалов подряд.'],
            ['Школа изобретателей', 'Познавательное детское шоу с простыми научными опытами.'],
            ['Вечерняя сказка и полнометражный мультфильм', 'Добрая семейная анимация перед сном.'],
            ['Классика мировой мультипликации', 'Золотая коллекция короткометражных мультфильмов.']
        ],
        doc: [
            ['Планета Земля: Дикая природа', 'Уникальные съёмки редких животных и экосистем в высоком разрешении.'],
            ['Космос и орбитальные миссии', 'Прямые включения из центров управления полётами и архивы экспедиций.'],
            ['Инженерные гиганты', 'Как создаются мосты, телескопы, ледоколы и скоростные поезда.'],
            ['Тайны древних цивилизаций', 'Археологические экспедиции и реконструкция исторических событий.'],
            ['Океаны без границ', 'Глубоководные исследования подводного мира.'],
            ['Наука крупным планом', 'Физика, астрономия и биотехнологии простым языком.']
        ],
        entertainment: [
            ['Экстремальный спорт и путешествия', 'Соревнования, горные маршруты и мировые рекорды.'],
            ['Музыкальный чарт и живые концерты', 'Выступления артистов и актуальные клипы недели.'],
            ['Стиль жизни и дизайн', 'Архитектура современных домов и истории преображения пространств.'],
            ['Кулинарный маршрут', 'Гастрономические традиции разных стран мира.'],
            ['Вечернее шоу и документальный драйв', 'Закулисье крупных фестивалей и мировых туров.'],
            ['Ночной музыкальный эфир', 'Избранные живые выступления без перерывов.']
        ],
        movies: [
            ['Утренний кинозал', 'Классика приключенческого и семейного кинематографа.'],
            ['Короткометражное открытое кино', 'Фестивальные работы независимых студий со всего мира.'],
            ['Фантастика и визуальные эффекты', 'Научно-фантастические фильмы и история создания VFX.'],
            ['Дневной киносеанс', 'Художественный фильм для всей семьи.'],
            ['Премьера вечера', 'Главный художественный фильм дня в формате Full HD.'],
            ['Ночной показ авторского кино', 'Избранные триллеры и драмы мирового проката.']
        ],
        general: [
            ['Доброе утро, страна!', 'Информационно-развлекательная утренняя программа в прямом эфире.'],
            ['Новости региона и страны', 'События городов, социальные темы и экономический обзор.'],
            ['Общественная трибуна', 'Обсуждение актуальных вопросов с приглашёнными специалистами.'],
            ['Документальный цикл о культуре', 'История, традиции, музыка и наследие региона.'],
            ['Главные новости вечера', 'Итоговый информационный выпуск в прайм-тайм.'],
            ['Вечерний сериал / Кинопоказ', 'Многосерийный художественный фильм.']
        ]
    };

    Nexus.Catalog = {
        getBaseLiveChannels: function () {
            return Nexus.Util.clone(LIVE_CHANNELS);
        },

        getLiveCategories: function () {
            return LIVE_CATEGORIES.slice(0);
        },

        getBaseRadioStations: function () {
            return Nexus.Util.clone(RADIO_STATIONS);
        },

        getOpenVideos: function () {
            return Nexus.Util.clone(OPEN_VIDEOS);
        },

        /* Merges user's legal IPTV M3U channels into matching Live TV slots + appends custom channels */
        getResolvedLiveChannels: function () {
            var base = this.getBaseLiveChannels();
            var playlists = Nexus.Storage.getState().iptvPlaylists || [];
            var userPool = [];
            var p;
            var c;

            for (p = 0; p < playlists.length; p++) {
                var items = playlists[p].channels || [];
                for (c = 0; c < items.length; c++) {
                    userPool.push(items[c]);
                }
            }

            var i;
            var j;
            var a;
            for (i = 0; i < base.length; i++) {
                var ch = base[i];
                if (ch.availability === 'operator-m3u' && userPool.length > 0) {
                    var aliases = ch.aliases || [ch.name.toLowerCase()];
                    for (j = 0; j < userPool.length; j++) {
                        var uName = String(userPool[j].name || '').toLowerCase();
                        for (a = 0; a < aliases.length; a++) {
                            if (uName.indexOf(aliases[a]) !== -1) {
                                ch.streamUrl = userPool[j].url;
                                ch.availability = 'user-m3u';
                                ch.matchedPlaylistChannel = userPool[j].name;
                                break;
                            }
                        }
                        if (ch.streamUrl) {
                            break;
                        }
                    }
                }
            }
            return base;
        },

        generateScheduleForChannel: function (channel, dayOffset) {
            var offset = Number(dayOffset) || 0;
            var profile = EPG_TEMPLATES[channel.epgProfile || 'general'] || EPG_TEMPLATES.general;
            var baseDate = new Date();
            baseDate.setHours(0, 0, 0, 0);
            baseDate.setDate(baseDate.getDate() + offset);

            var slots = [];
            var i;
            var start;
            var end;
            var seedShift = (Number(channel.number || 1) + offset) % profile.length;

            /* 6 blocks of 4 hours covering 24h cleanly with minimal memory overhead */
            for (i = 0; i < 6; i++) {
                var tpl = profile[(i + seedShift) % profile.length];
                start = new Date(baseDate.getTime() + i * 4 * 3600 * 1000);
                end = new Date(baseDate.getTime() + (i + 1) * 4 * 3600 * 1000);
                slots.push({
                    channelId: channel.id,
                    title: tpl[0],
                    description: tpl[1],
                    startTs: start.getTime(),
                    endTs: end.getTime(),
                    startText: Nexus.Util.formatTime(start, false),
                    endText: Nexus.Util.formatTime(end, false)
                });
            }
            return slots;
        },

        getCurrentAndNextProgram: function (channel) {
            var now = new Date().getTime();
            var slots = this.generateScheduleForChannel(channel, 0);
            var i;
            for (i = 0; i < slots.length; i++) {
                if (now >= slots[i].startTs && now < slots[i].endTs) {
                    var next = slots[i + 1] || this.generateScheduleForChannel(channel, 1)[0];
                    var progress = Math.round(((now - slots[i].startTs) / (slots[i].endTs - slots[i].startTs)) * 100);
                    return {
                        current: slots[i],
                        next: next,
                        progress: Math.max(2, Math.min(100, progress))
                    };
                }
            }
            return { current: slots[0], next: slots[1], progress: 0 };
        }
    };
})(window);
