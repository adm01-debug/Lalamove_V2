-- A mascara de telefone em texto livre (20270110012000). Cada linha e um formato que a pessoa escreve na
-- observacao: mascarado tem de sair "***RESTRITO***" com o texto em volta intacto.
\set ON_ERROR_STOP on

DO $$
DECLARE
  caso record;
BEGIN
  FOR caso IN
    SELECT * FROM (VALUES
      ('(11) 98765-4321',          '***RESTRITO***'),
      ('+55 (11) 98765-4321',      '***RESTRITO***'),
      ('(11) 3456-7890',           '***RESTRITO***'),
      ('11 98765-4321',            '***RESTRITO***'),
      ('98765-4321',               '***RESTRITO***'),
      ('3456-7890',                '***RESTRITO***'),
      ('011 98765-4321',           '011 ***RESTRITO***'),   -- o zero da operadora nao e do numero
      ('011 3456-7890',            '011 ***RESTRITO***'),   -- o zero da operadora nao e do numero
      ('5511987654321',            '***RESTRITO***'),
      ('+5511987654321',           '***RESTRITO***'),
      ('11.98765.4321',            '***RESTRITO***'),
      ('(21) 3456.7890',           '***RESTRITO***'),
      ('Portaria: 11 98765-4321',  'Portaria: ***RESTRITO***'),
      ('ligar 98765-4321 ou 3456-7890', 'ligar ***RESTRITO*** ou ***RESTRITO***'),
      ('periodo 2024-2025',        'periodo ***RESTRITO***'),   -- anos separados por hifen sao lidos como numero
      ('sem numero aqui',          'sem numero aqui'),
      ('OS1234',                   'OS1234'),
      ('pedido 20261229',          'pedido ***RESTRITO***')   -- oito digitos juntos sao lidos como numero
    ) AS t(entrada, esperado)
  LOOP
    IF public.mascarar_telefones(caso.entrada) IS DISTINCT FROM caso.esperado THEN
      RAISE EXCEPTION 'mascara errada: "%" virou "%", esperado "%"',
        caso.entrada, public.mascarar_telefones(caso.entrada), caso.esperado;
    END IF;
  END LOOP;
END
$$;

-- A mascara e so da casa: visitante nao chama, pessoa logada e o servidor chamam.
DO $$
BEGIN
  IF has_function_privilege('anon', 'public.mascarar_telefones(text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon executa a mascara';
  END IF;
  IF NOT has_function_privilege('authenticated', 'public.mascarar_telefones(text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'authenticated perdeu a mascara';
  END IF;
END
$$;
