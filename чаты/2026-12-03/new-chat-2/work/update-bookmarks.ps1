$ErrorActionPreference='Stop'
$src='C:/Users/Сергей Гусев/Desktop/bookmarks_03.12.2026.html'
$items=Get-Content work/bookmark-items.json -Raw | ConvertFrom-Json
$meta=Get-Content work/bookmark-tabs.json -Raw | ConvertFrom-Json
$map=@{}
foreach($entry in $meta){
  $tabs=@(foreach($row in $entry.Data){
    if($row -match '^gid=(\d+)\t([^\t]+)\t(?:\d+×\d+|undefined×undefined)$'){
      [pscustomobject]@{Gid=$Matches[1];Title=$Matches[2]}
    }
  })
  if(!$tabs.Count){continue}
  $chosen=$null
  $rule='первая'
  foreach($month in @('декабрь|december','ноябрь|november')){
    $candidates=@($tabs | Where-Object {$_.Title -match "(?i)(?<![\p{L}])(?:$month)(?![\p{L}])"})
    $candidates=@($candidates | Where-Object {$_.Title -notmatch '(?<!\d)(?:20(?:1\d|2[0-5]|2[7-9]|3\d)|1\d|2[0-5]|2[7-9])\s*(?:г\.?)?\s*$'}); if(!$candidates.Count){continue}
    $chosen=$candidates | Where-Object {$_.Title -match '(?<!\d)(?:2026|26)(?!\d)'} | Select-Object -First 1
    if(!$chosen){$chosen=$candidates[0]}
    $rule=if($month.StartsWith('декабрь')){'декабрь'}else{'ноябрь'}
    break
  }
  if(!$chosen){$chosen=$tabs[0]}
  $map[$entry.Id]=[pscustomobject]@{Gid=$chosen.Gid;Title=$chosen.Title;Rule=$rule}
}
$map['1HQvb4V1X_9yl3jaf3cRpNFSU7dIxeebK']=@{Gid='8729370';Title='Общая сводка';Rule='первая'}
$map['1Iaszx-l5WzbU1-4ElQoBg7OwSJLUxu6S']=@{Gid='960667296';Title='Ноябрь 2026';Rule='ноябрь'}
$map['1gR9Nw7rkX0hvCvhjKJJ-LGDdUSi3EAvK']=@{Gid='1007895491';Title='Июнь 2026';Rule='первая'}
$map['1aHFa64vNT9Vh6f9SLqMPLYqlKdxVpwAY']=@{Gid='1793450297';Title='Общая сводка';Rule='первая'}
$raw=[IO.File]::ReadAllText($src)
$lines=[regex]::Split($raw,'(?<=\n)')
$results=foreach($item in $items){
  $choice=$map[$item.Id]
  if(!$choice){
    [pscustomobject]@{Folder=$item.Folder;Name=$item.Name;Id=$item.Id;State='не проверено';Title='';Url=$item.Url}
    continue
  }
  $url=[UriBuilder]::new([Net.WebUtility]::HtmlDecode($item.Url))
  $query=@($url.Query.TrimStart('?').Split('&') | Where-Object {$_ -and $_ -notmatch '^gid='})
  $url.Query=($query + "gid=$($choice.Gid)") -join '&'
  $url.Fragment="gid=$($choice.Gid)"
  $newUrl=$url.Uri.AbsoluteUri
  $state='уже верно'
  if($item.Url -notmatch "(?:[?#&]|&amp;)gid=$($choice.Gid)(?:$|[&#])" -or ($item.Url -match '#gid=(\d+)' -and $Matches[1] -ne $choice.Gid)){
    $oldAttr='HREF="'+$item.Url+'"'
    $newAttr='HREF="'+[Net.WebUtility]::HtmlEncode($newUrl)+'"'
    if(!$lines[$item.Line].Contains($oldAttr)){throw "No matching bookmark at line $($item.Line)"}
    $lines[$item.Line]=$lines[$item.Line].Replace($oldAttr,$newAttr)
    $state='обновлено'
  }
  [pscustomobject]@{Folder=$item.Folder;Name=$item.Name;Id=$item.Id;State=$state;Title=$choice.Title;Rule=$choice.Rule;Url=$newUrl}
}
$out=Join-Path $PWD 'outputs/bookmarks_03.12.2026_updated.html'
[IO.File]::WriteAllText($out,($lines -join ''),[Text.UTF8Encoding]::new($false))
$saved=[IO.File]::ReadAllText($out)
if($saved -cne ($lines -join '')){throw 'Output verification failed'}
$sourceLines=[regex]::Split($raw,'(?<=\n)')
$changed=@(for($i=0;$i -lt $lines.Count;$i++){if($lines[$i] -cne $sourceLines[$i]){
  if(($lines[$i] -replace 'HREF="[^"]*"','') -cne ($sourceLines[$i] -replace 'HREF="[^"]*"','')){throw "Unexpected edit at line $i"}
  $i
}})
if($changed.Count -ne @($results | Where-Object State -eq 'обновлено').Count){throw 'Mismatch in number of URL changes'}
$results | ConvertTo-Json -Depth 4 | Set-Content work/bookmark-results.json -Encoding utf8
$results | Group-Object State,Rule | Select-Object Name,Count
$results | Where-Object State -eq 'не проверено' | Select-Object Name,Id

