<?php
declare(strict_types=1);
abstract class Model
{
    protected PDO $db;
    public function __construct(PDO $db)
    {
        $this->db = $db;
    }
    protected function run(string $sql, array $values = []): PDOStatement
    {
        $st = $this->db->prepare($sql);
        foreach (array_values($values) as $i => $v) {
            $st->bindValue(
                $i + 1,
                $v,
                is_int($v)
                    ? PDO::PARAM_INT
                    : ($v === null
                        ? PDO::PARAM_NULL
                        : (is_bool($v)
                            ? PDO::PARAM_BOOL
                            : PDO::PARAM_STR)),
            );
        }
        $st->execute();
        return $st;
    }
    protected function all(string $sql, array $values = []): array
    {
        return $this->run($sql, $values)->fetchAll();
    }
    protected function one(string $sql, array $values = []): ?array
    {
        return $this->run($sql, $values)->fetch() ?: null;
    }
    protected function atomic(callable $operation)
    {
        $this->db->beginTransaction();
        try {
            $result = $operation();
            $this->db->commit();
            return $result;
        } catch (Throwable $e) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $e;
        }
    }
}
