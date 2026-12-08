<?php
declare(strict_types=1);
/** Shared domain validation, independent of HTTP controllers and persistence. */
final class Validator
{
    public static function text($value, string $label, int $min = 1, int $max = 160): string
    {
        if (!is_string($value)) {
            throw new HttpError("Please enter a valid {$label}.");
        }
        $value = trim($value);
        $n = preg_match_all('/./us', $value);
        if ($n < $min || $n > $max) {
            throw new HttpError("Please enter a valid {$label} ({$min}–{$max} characters).");
        }
        return $value;
    }
    public static function id($value): int
    {
        $id = filter_var($value, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
        if ($id === false) {
            throw new HttpError('Invalid record.');
        }
        return $id;
    }
    public static function dateValue($value): string
    {
        if (!is_string($value) || !preg_match('/^\d{4}-\d{2}-\d{2}$/D', $value)) {
            throw new HttpError('Enter a valid date.');
        }
        $d = DateTimeImmutable::createFromFormat('!Y-m-d', $value);
        if (!$d || $d->format('Y-m-d') !== $value) {
            throw new HttpError('Enter a valid date.');
        }
        return $value;
    }
    public static function group($value): string
    {
        if (!in_array($value, ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'], true)) {
            throw new HttpError('Choose a valid blood group.');
        }
        return $value;
    }
}
