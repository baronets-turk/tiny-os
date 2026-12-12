PORT ?= 8768
URL := http://127.0.0.1:$(PORT)/

.PHONY: help build verify dev serve stop restart open pdf pdf-ru

help:
	@echo "make dev       build, serve at $(URL), rebuild and reload the page on every change"
	@echo "make stop      stop the server on port $(PORT)"
	@echo "make restart   stop, then dev"
	@echo "make open      open the book in the browser"
	@echo "make build     build index.html once"
	@echo "make verify    languages, glossary links, code quotes against git tags, answers, every page in Chrome"
	@echo "make pdf       export build/os-book.pdf"
	@echo "make pdf-ru    export the Russian book, build/os-book.ru.pdf"

build:
	node tools/build.mjs

verify:
	node tools/verify.mjs

dev: build
	@if curl -s --noproxy '*' -o /dev/null $(URL); then echo "Already running at $(URL)"; exit 0; fi; \
	PORT=$(PORT) node tools/serve.mjs

serve: dev

stop:
	@pid=$$(lsof -ti tcp:$(PORT) -sTCP:LISTEN | head -1); \
	if [ -n "$$pid" ]; then kill $$pid && echo "Stopped server on port $(PORT)"; else echo "Nothing is running on port $(PORT)"; fi

restart: stop dev

open:
	open $(URL)

pdf: build
	@mkdir -p build
	node tools/pdf.mjs build/os-book.pdf

pdf-ru: build
	@mkdir -p build
	LANG_BOOK=ru node tools/pdf.mjs build/os-book.ru.pdf
