-- ======================================================
-- ESTOCA — dados de demonstração
-- Rode no Supabase: SQL Editor > New query > colar > Run
-- Execute uma única vez: se já houver movimentações,
-- o script não insere nada para não duplicar o saldo.
-- ======================================================

do $$
begin
    if exists (select 1 from public.movimentacao) then
        raise notice 'Seed já aplicado: nenhuma movimentação inserida.';
        return;
    end if;

    insert into public.funcionario (nome, cpf, telefone, funcao) values
        ('Ana Ribeiro',     '11111111111', '(11) 99999-0001', 'Almoxarife'),
        ('Bruno Carvalho',  '22222222222', '(11) 99999-0002', 'Conferente')
    on conflict (cpf) do nothing;

    insert into public.produto (sku, nome, categoria, unidade, preco, quant_min, status) values
        ('CAN-001', 'Caneta esferográfica azul', 'Papelaria',  'un',  1.80, 20, true),
        ('PAP-002', 'Papel A4 (resma)',          'Papelaria',  'pc', 24.90,  5, true),
        ('DET-003', 'Detergente neutro 500 ml',  'Limpeza',    'un',  3.20, 12, true),
        ('LUV-004', 'Luva de látex (par)',       'Segurança',  'par', 2.10, 30, true)
    on conflict (sku) do nothing;

    insert into public.movimentacao (id_produto, id_funcionario, tipo, quantidade, observacao)
    select p.id_produto, f.id_funcionario, m.tipo::public.tipo_movimentacao, m.quantidade, m.observacao
    from (values
        ('CAN-001', '11111111111', 'entrada', 100, 'Carga inicial'),
        ('CAN-001', '22222222222', 'saida',    85, 'Reposição das mesas'),
        ('PAP-002', '11111111111', 'entrada',  20, 'Carga inicial'),
        ('PAP-002', '22222222222', 'saida',    16, 'Uso do administrativo'),
        ('DET-003', '11111111111', 'entrada',  40, 'Carga inicial'),
        ('DET-003', '22222222222', 'saida',     5, 'Limpeza do galpão'),
        ('LUV-004', '11111111111', 'entrada',  50, 'Carga inicial'),
        ('LUV-004', '22222222222', 'saida',    20, 'Equipe de conferência')
    ) as m(sku, cpf, tipo, quantidade, observacao)
    join public.produto p on p.sku = m.sku
    join public.funcionario f on f.cpf = m.cpf;
end $$;
