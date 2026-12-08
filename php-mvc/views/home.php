<?php
declare(strict_types=1);
/** @var array $data Validated public view model provided by PublicController. */
$e=static fn($v):string=>htmlspecialchars((string)$v,ENT_QUOTES|ENT_SUBSTITUTE,'UTF-8');
$icon=static fn(string $name):string=>'<svg class="ico" aria-hidden="true"><use href="/icons.svg#'.htmlspecialchars($name,ENT_QUOTES,'UTF-8').'"/></svg>';
$parts=[];foreach($data['stats'] as $key=>$n)$parts['{{'.$key.'}}']=number_format((int)$n);
$parts['{{districtOptions}}']='';foreach($data['districts'] as $d)$parts['{{districtOptions}}'].='<option value="'.(int)$d['id'].'">'.$e($d['name']).'</option>';
ob_start();foreach($data['donors'] as $donor)require __DIR__.'/partials/donor.php';$parts['{{donorCards}}']=(string)ob_get_clean();
ob_start();foreach(array_slice($data['requests'],0,3) as $request)require __DIR__.'/partials/request.php';$parts['{{requestCards}}']=(string)ob_get_clean();
$template=(string)file_get_contents(__DIR__.'/home.html');
if(!is_file(dirname(__DIR__).'/public/downloads/hemolink-php.zip'))$template=(string)preg_replace('~<a href="/downloads/hemolink-php\.zip".*?</a>~s','',$template);
?><!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#db3446"><meta name="description" content="Find eligible blood donors and respond to urgent requests across Bangladesh."><title>HemoLink — Bangladesh Blood Donation Network</title><link rel="icon" href="/images/hemolink-mark.svg"><link rel="preload" href="/fonts/dm-sans.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="/css/style.css"></head><body><div id="hemolink-app"><?=strtr($template,$parts)?></div><script id="hemolink-data" type="application/json"><?=json_encode($data,JSON_THROW_ON_ERROR|JSON_HEX_TAG|JSON_HEX_AMP|JSON_HEX_APOS|JSON_HEX_QUOT|JSON_UNESCAPED_UNICODE)?></script><script type="module" src="/js/app.js"></script></body></html>
