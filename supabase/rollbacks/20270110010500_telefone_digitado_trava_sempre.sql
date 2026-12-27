-- Volta da 20270110010500: os gatilhos voltam ao modo comum (continuam ligados).
ALTER TABLE public.pedido_telefones_digitados ENABLE TRIGGER so_acrescenta;
ALTER TABLE public.pedido_telefones_digitados ENABLE TRIGGER so_acrescenta_truncate;
