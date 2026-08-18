#!/bin/bash

echo "==============================="
echo "    Instalador do App Python    "
echo "==============================="

# Caminho do arquivo de variáveis
ARQUIVO_VARIAVEIS="/root/instalador_single_oficial/VARIAVEIS_INSTALACAO"

# Carrega variáveis da empresa
carregar_variaveis() {
  if [ -f "$ARQUIVO_VARIAVEIS" ]; then
    source "$ARQUIVO_VARIAVEIS"
  else
    empresa="equipechat"
  fi
}
carregar_variaveis

CAMINHO_API="/home/deploy/${empresa:-equipechat}/api_transcricao/main.py"
APP_NAME="api_transcricao"

# Atualizar pacotes
sudo apt update && sudo apt upgrade -y

# Instalar ffmpeg corretamente (do repositório oficial da distribuição)
FFMPEG_BIN="$(command -v ffmpeg || true)"
if [ -n "$FFMPEG_BIN" ] && ! ldd "$FFMPEG_BIN" 2>/dev/null | grep -q "not found"; then
  echo "✅ ffmpeg já instalado e funcional ($FFMPEG_BIN)"
else
  if [ -n "$FFMPEG_BIN" ]; then
    echo "📦 ffmpeg existente está quebrado (libs ausentes). Removendo..."
    sudo rm -f "$FFMPEG_BIN" "$(command -v ffprobe 2>/dev/null)" "$(command -v ffplay 2>/dev/null)" 2>/dev/null || true
    sudo apt remove --purge ffmpeg -y 2>/dev/null || true
  fi
  echo "📦 Instalando ffmpeg via apt..."
  sudo apt update -y
  sudo apt install -y ffmpeg
  echo "🔍 Verificando instalação..."
  if ! command -v ffmpeg >/dev/null 2>&1; then
    echo "❌ ERRO: falha ao instalar ffmpeg via apt."
    exit 1
  fi
  if ldd "$(command -v ffmpeg)" 2>/dev/null | grep -q "not found"; then
    echo "❌ ERRO: ffmpeg instalado mas com bibliotecas faltando."
    ldd "$(command -v ffmpeg)" | grep "not found"
    exit 1
  fi
  ffmpeg -version | head -1
fi

# Verificar e instalar Python3
if command -v python3 &>/dev/null; then
  echo "✅ Python3 já instalado: $(python3 --version)"
else
  echo "📦 Instalando Python3..."
  sudo apt install -y python3
fi

# Verificar e instalar pip3
if command -v pip3 &>/dev/null; then
  echo "✅ pip3 já instalado: $(pip3 --version)"
else
  echo "📦 Instalando pip3..."
  sudo apt install -y python3-pip
fi

# Verificar e instalar venv
if python3 -m venv --help &>/dev/null; then
  echo "✅ python3-venv já instalado"
else
  echo "📦 Instalando python3-venv..."
  sudo apt install -y python3-venv
fi

# Verificar e instalar flac
if command -v flac &>/dev/null; then
  echo "✅ flac já instalado"
else
  echo "📦 Instalando flac..."
  sudo apt install -y flac
fi

# Instalar dependências do Python
pip3 install flask SpeechRecognition pydub ffmpeg-python python-dotenv

# Instalar PM2 (se não tiver)
if command -v pm2 &>/dev/null; then
  echo "✅ PM2 já instalado"
else
  echo "📦 Instalando PM2..."
  sudo npm install -g pm2
fi

# Verificar se o arquivo main.py existe
if [ ! -f "$CAMINHO_API" ]; then
  echo "❌ ERRO: Arquivo não encontrado: $CAMINHO_API"
  exit 1
fi

# Inicia com PM2
pm2 start "$CAMINHO_API" --interpreter python3 --name "$APP_NAME"

# Salvar configuração do PM2
pm2 save

# Ativar PM2 para iniciar junto com o servidor
pm2 startup

echo "=============================================="
echo " Instalação concluída com sucesso! ✅"
echo " App rodando no PM2 com o nome: $APP_NAME"
echo "=============================================="
echo ""
echo "=============================================="
echo "  CREDENCIAIS DE ACESSO PADRÃO"
echo "=============================================="
echo "  Email: admin@equipechat.com"
echo "  Senha: adminpro"
echo "=============================================="
