# Práctica reversible de Git

Se editaron dos regiones separadas de este archivo y se ejecutó `git add -p`: se preparó la primera y se dejó la segunda sin preparar.

`git diff --staged` mostró solo la primera región y `git diff` mostró la segunda. `git restore --staged` vació el índice manteniendo las ediciones. `git restore` devolvió el archivo a su versión original.

La salida completa está en [git-tres-zonas.txt](evidencias/git-tres-zonas.txt). La prueba descartó únicamente sus propios cambios de demostración.

Nota temporal del ejercicio: esta línea se publicará y luego se deshará con un nuevo commit.
