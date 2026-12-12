PORT ?= 8768
URL := http://127.0.0.1:$(PORT)/

.PHONY: help build verify dev serve stop restart open pdf pdf-ru publish

help:
	@echo "make dev       build, serve at $(URL), rebuild and reload the page on every change"
	@echo "make stop      stop the server on port $(PORT)"
	@echo "make restart   stop, then dev"
	@echo "make open      open the book in the browser"
	@echo "make build     build index.html once"
	@echo "make verify    languages, glossary links, code quotes against git tags, answers, every page in Chrome"
	@echo "make pdf       export build/os-book.pdf"
	@echo "make pdf-ru    export the Russian book, build/os-book.ru.pdf"
	@echo "make publish   push the committed index.html to the gh-pages branch (GitHub Pages)"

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

publish:
	@git diff --quiet HEAD -- index.html || { echo "index.html has uncommitted changes: commit them first"; exit 1; }
	@git fetch -q origin gh-pages 2>/dev/null || true; \
	nojekyll=$$(git hash-object -w /dev/null); \
	page=$$(git rev-parse HEAD:book/index.html); \
	tree=$$(printf '100644 blob %s\t.nojekyll\n100644 blob %s\tindex.html\n' $$nojekyll $$page | git mktree); \
	parent=$$(git rev-parse -q --verify origin/gh-pages || true); \
	if [ -n "$$parent" ] && [ "$$(git rev-parse $$parent^{tree})" = "$$tree" ]; then echo "gh-pages is up to date"; exit 0; fi; \
	commit=$$(git commit-tree $$tree $${parent:+-p $$parent} -m "Book from $$(git rev-parse --short HEAD)"); \
	git push -q origin $$commit:refs/heads/gh-pages && echo "Published book from $$(git rev-parse --short HEAD)"
