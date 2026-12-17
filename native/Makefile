CC ?= cc
CFLAGS ?= -O3 -DNDEBUG -std=c11 -Wall -Wextra -Werror -march=native
OUT ?= ../out

.PHONY: all scalar threaded clean
all: scalar threaded
scalar: $(OUT)/physxom-native
threaded: $(OUT)/physxom-native-omp

$(OUT):
	mkdir -p $(OUT)

$(OUT)/physxom-native: physxom_native.c | $(OUT)
	$(CC) $(CFLAGS) $< -lm -o $@

$(OUT)/physxom-native-omp: physxom_native.c | $(OUT)
	$(CC) $(CFLAGS) -fopenmp $< -lm -o $@

clean:
	rm -f $(OUT)/physxom-native $(OUT)/physxom-native-omp
