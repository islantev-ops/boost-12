$ErrorActionPreference = 'Stop'
$utf8 = [System.Text.UTF8Encoding]::new($false, $true)
$targets = @(
    @{ Path = 'C:\Users\Сергей Гусев\.codex\AGENTS.md'; Heading = '## Порядок работы Codex — 2026-12-16'; Body = @'
## Порядок работы Codex — 2026-12-16

- Выбирай наиболее экономную достаточную модель и усилие. Указывай в ТЗ цель, объём, источники и критерии проверки. Усиливай модель при риске для качества.
- Контролируй текущую работу Codex. Не повторяй идущую работу без необходимости, не архивируй активные чаты, не беспокой пользователя рутинными согласованиями. Обязательные разрешения не обходи.
- По просьбе «запомни» передавай в Codex отдельную короткую задачу на экономной модели без копирования всей переписки.
- Тексты для пересылки выдавай отдельным копируемым блоком с заголовками, абзацами и буквальными маркерами • для Telegram.
- Если точный хоткей известен, сразу давай его.
'@ },
    @{ Path = 'D:\GPT Codex Redstar\AGENTS.md'; Heading = '## Рабочие правила Redstar — 2026-12-16'; Body = @'
## Рабочие правила Redstar — 2026-12-16

- Диаграмму SEO/GEO/ТП веди только в её существующем чате. Продвижение представляй единым продуктом. Клиенту показывай цену и состав без внутренних часов и ставок.
- Декабрьскую сводную сверяй с источниками. Не дублируй менеджерские и исполнительские часы. Строки с часами оставляй видимыми, строки без часов можно скрывать. Ссылки менеджеров веди на проектные вкладки, разработчиков на вкладку месяца.
- Хронос не трогай. «Полный привод» по техработам относись к поддержке. SEO-ссылки Наташи относи к «Исполнитель SEO».
- Поддерживай актуальный справочник SLA по назначению, зачёту ответов, алертам, дашбордам и публикации. Штатный деплой проводи через GitHub Actions, без SFTP. При ошибке не повторяй деплой и не откатывай без согласования.
'@ }
)
foreach ($target in $targets) {
    $override = Join-Path (Split-Path -Parent $target.Path) 'AGENTS.override.md'
    if ((Test-Path -LiteralPath $override) -and (Get-Item -LiteralPath $override).Length -gt 0) { throw "Nonempty override: $override" }
    if (!(Test-Path -LiteralPath $target.Path -PathType Leaf)) { throw "Missing file: $($target.Path)" }
    $original = [System.IO.File]::ReadAllBytes($target.Path)
    $content = $utf8.GetString($original)
    if ($content.Contains($target.Heading) -and !$content.Contains($target.Body.Replace("`r`n", "`n")) -and !$content.Contains($target.Body.Replace("`n", "`r`n").Replace("`r`r", "`r"))) { throw "Existing heading needs review: $($target.Path)" }
    $target.Original = $original
    $target.Skip = $content.Contains($target.Heading)
}
foreach ($target in $targets) {
    if (!$target.Skip) {
        $addition = "`r`n`r`n" + $target.Body.Replace("`r`n", "`n").Replace("`n", "`r`n") + "`r`n"
        $stream = [System.IO.File]::Open($target.Path, [System.IO.FileMode]::Append, [System.IO.FileAccess]::Write, [System.IO.FileShare]::Read)
        try { $data = $utf8.GetBytes($addition); $stream.Write($data, 0, $data.Length) } finally { $stream.Dispose() }
    }
    $after = [System.IO.File]::ReadAllBytes($target.Path)
    if ($after.Length -lt $target.Original.Length) { throw "Length verification failed: $($target.Path)" }
    for ($i = 0; $i -lt $target.Original.Length; $i++) { if ($after[$i] -ne $target.Original[$i]) { throw "Original bytes changed: $($target.Path)" } }
    if (!$utf8.GetString($after).Contains($target.Heading)) { throw "Heading verification failed: $($target.Path)" }
    Write-Output "Verified: $($target.Path)"
}
