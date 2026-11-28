// Relatos prontos para demonstração ao vivo (espelho de dados/ao_vivo.json)
export const EXEMPLOS_AO_VIVO = [
  {
    id: 'V-1',
    titulo: 'Falsa central (A)',
    subtitulo: 'Conta laranja nova',
    esperado: 'A',
    texto:
      'Bom dia, quero registrar o que aconteceu ontem. Me ligaram dizendo que era da central de segurança do meu banco, o rapaz se apresentou como Ricardo Menezes e falou que tinha uma compra suspeita e que minha conta ia ser bloqueada em 30 minutos se eu não fizesse a validação. Ele me passou o protocolo SEG-771204 e pediu pra eu ligar de volta no (11) 9 0533-0697 caso a ligação caísse. Fiquei nervosa e fiz um Pix de R$ 3.150,00 pra chave marcos.rocha77@gmail.com, titular Marcos Antonio Rocha, conta no Nubank, que ele disse que era uma conta de proteção. Depois liguei no banco e não existia nada disso. Moro em Sorocaba/SP.',
  },
  {
    id: 'V-2',
    titulo: 'Loja falsa (C)',
    subtitulo: 'Perfil Instagram + laranja nova',
    esperado: 'C',
    texto:
      'Vi uma promoção de air fryer na página instagram.com/achadinhos.blackfriday, estava quase metade do preço. Chamei no direct e uma moça chamada Bruna me atendeu, disse que o frete era grátis só até meia-noite. Paguei R$ 389,90 no Pix, chave 11 97345 2210, no nome de Rafael Lima, banco Inter. Nunca recebi código de rastreio e agora a página me bloqueou. Sou de Joinville/SC.',
  },
  {
    id: 'V-3',
    titulo: 'Falsa central (D)',
    subtitulo: 'Mesma frase do kit da A',
    esperado: 'D',
    texto:
      'Recebi uma ligação de uma mulher que se identificou como doutora Patrícia Albuquerque, do setor jurídico do banco. Ela disse que minha conta seria bloqueada em 30 minutos por causa de um acesso estranho e me mandou um link pra gerar um token: https://token-seguranca.net/validar. Disse pra eu falar com ela pelo WhatsApp +55 21 91986-2635 e me deu o protocolo 2026/004417. Seguindo as instruções transferi R$ 4.200 para a chave renata.prado@hotmail.com, titular Renata Prado, Banco Original. Sou de Juiz de Fora - MG.',
  },
  {
    id: 'V-4',
    titulo: 'Só telefone (A)',
    subtitulo: 'Sem chave Pix, outra grafia',
    esperado: 'A',
    texto:
      'Minha mãe de 78 anos caiu num golpe semana passada. Ligaram dizendo ser do banco e pediram pra ela retornar no número 11 90533 0697. Ela fez a transferência mas não anotou a chave, só lembra que era uns R$ 1.800. Estamos em Bauru/SP.',
  },
  {
    id: 'V-5',
    titulo: 'Isolado com isca',
    subtitulo: 'Nome comum + frase do kit (caso novo)',
    esperado: null,
    texto:
      'Um tal de Ricardo Souza me ligou falando que era do banco e que a conta seria bloqueada em 30 minutos. Pediu pra eu ligar no (31) 9 8812-4407 para confirmar. Fiz um Pix de R$ 950 para a chave 52a1c7e0-3f4d-4b2a-9e61-0d7c55a9b812 do Banco Pan, titular Gilberto Nunes. Belo Horizonte/MG.',
  },
]
