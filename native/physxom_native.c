#define _POSIX_C_SOURCE 200809L
#include <errno.h>
#include <math.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>
#ifdef _OPENMP
#include <omp.h>
#endif

static double now_ms(void) { struct timespec value; clock_gettime(CLOCK_MONOTONIC, &value); return value.tv_sec * 1000.0 + value.tv_nsec / 1000000.0; }
static void *aligned_zero(size_t bytes) { void *value = NULL; if (posix_memalign(&value, 64, bytes) != 0) return NULL; memset(value, 0, bytes); return value; }

int main(int argc, char **argv) {
    size_t bodies = argc > 1 ? strtoull(argv[1], NULL, 10) : 20000;
    int steps = argc > 2 ? atoi(argv[2]) : 200;
    int threads = argc > 3 ? atoi(argv[3]) : 1;
    if (!bodies || steps <= 0 || threads <= 0) { fprintf(stderr, "usage: %s [bodies] [steps] [threads]\n", argv[0]); return 2; }
#ifdef _OPENMP
    omp_set_num_threads(threads);
#else
    threads = 1;
#endif
    float *px = aligned_zero(bodies * sizeof(float)), *py = aligned_zero(bodies * sizeof(float)), *pz = aligned_zero(bodies * sizeof(float));
    float *vx = aligned_zero(bodies * sizeof(float)), *vy = aligned_zero(bodies * sizeof(float)), *vz = aligned_zero(bodies * sizeof(float));
    if (!px || !py || !pz || !vx || !vy || !vz) { fprintf(stderr, "allocation failed: %s\n", strerror(errno)); return 3; }
    for (size_t index = 0; index < bodies; index++) { px[index] = (float)index; py[index] = 10.0f; }
    const float dt = 1.0f / 60.0f, gravity = -9.81f;
    double started = now_ms();
#ifdef _OPENMP
    if (threads > 1) {
#pragma omp parallel
        {
            for (int step = 0; step < steps; step++) {
#pragma omp for schedule(static)
                for (size_t index = 0; index < bodies; index++) {
                    vy[index] += gravity * dt;
                    px[index] += vx[index] * dt; py[index] += vy[index] * dt; pz[index] += vz[index] * dt;
                }
            }
        }
    } else
#endif
    {
        for (int step = 0; step < steps; step++) {
            for (size_t index = 0; index < bodies; index++) {
                vy[index] += gravity * dt;
                px[index] += vx[index] * dt; py[index] += vy[index] * dt; pz[index] += vz[index] * dt;
            }
        }
    }
    double elapsed = now_ms() - started;
    double expectedVelocity = gravity * dt * steps;
    double expectedPosition = 10.0 + gravity * dt * dt * steps * (steps + 1) * 0.5;
    double maxError = 0.0, checksum = 0.0;
    for (size_t index = 0; index < bodies; index++) { double errorV = fabs(vy[index] - expectedVelocity), errorP = fabs(py[index] - expectedPosition); if (errorV > maxError) maxError = errorV; if (errorP > maxError) maxError = errorP; checksum += py[index] + vy[index]; }
    size_t memory = bodies * sizeof(float) * 6;
    printf("{\"backend\":\"native-c\",\"bodies\":%zu,\"steps\":%d,\"threads\":%d,\"elapsedMs\":%.9f,\"stepsPerSecond\":%.3f,\"memoryBytes\":%zu,\"maxError\":%.9g,\"checksum\":%.9f,\"openmp\":%s}\n", bodies, steps, threads, elapsed, steps * 1000.0 / elapsed, memory, maxError, checksum,
#ifdef _OPENMP
    "true"
#else
    "false"
#endif
    );
    free(px); free(py); free(pz); free(vx); free(vy); free(vz);
    return maxError <= 1e-3 ? 0 : 4;
}
