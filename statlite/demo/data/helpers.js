(function () {
  const MIB = 1024 ** 2;
  const GIB = 1024 ** 3;
  const MINUTE = 60_000;
  const HOUR = 60 * MINUTE;
  const DAY = 24 * HOUR;
  const POLL = 30_000;
  const ATTENTION_WINDOW = 10 * MINUTE;
  const RANGES = {
    "1h": { duration: HOUR },
    "24h": { duration: DAY, bucket: 5 * MINUTE },
    "7d": { duration: 7 * DAY, bucket: 30 * MINUTE },
    "30d": { duration: 30 * DAY, bucket: 2 * HOUR },
    "90d": { duration: 90 * DAY, bucket: 6 * HOUR }
  };

  function mulberry32(seed) {
    return () => {
      let value = seed = (seed + 0x6D2B79F5) | 0;
      value = Math.imul(value ^ (value >>> 15), value | 1);
      value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
      return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    };
  }

  function localLoad(time, peakHour) {
    const hour = time.getHours() + time.getMinutes() / 60;
    const cycle = (1 + Math.cos((hour - peakHour) * Math.PI / 12)) / 2;
    const weekend = time.getDay() === 0 || time.getDay() === 6;
    return cycle ** 2 * (weekend ? 0.48 : 1);
  }

  // Each successful poll has the same gauges for its target. Only latency can be null.
  function bucketSeries(start, width, host) {
    const points = [];
    let nextBoundary = start;
    let point;
    let samples = 0;
    let weightedLatency = 0;
    let latencyRequests = 0;

    function flush() {
      if (!point) return;
      point.heap_used_bytes /= samples;
      point.process_cpu_usage /= samples;
      if (host) {
        point.host_cpu_usage /= samples;
        point.host_memory_used_bytes /= samples;
        point.host_memory_total_bytes /= samples;
        point.host_disk_used_bytes /= samples;
        point.host_disk_total_bytes /= samples;
        point.host_disk_usage /= samples;
      }
      point.average_latency_seconds = latencyRequests ? weightedLatency / latencyRequests : null;
      points.push(point);
      point = undefined;
      samples = 0;
      weightedLatency = 0;
      latencyRequests = 0;
    }

    return {
      start,
      add(time, metrics) {
        if (time >= nextBoundary) {
          flush();
          const aligned = Math.floor(time / width) * width;
          nextBoundary = aligned + width;
          const bucket = Math.max(start, aligned);
          point = { timestamp: new Date(bucket).toISOString(), ...metrics };
        } else {
          point.requests += metrics.requests;
          point.http_404 += metrics.http_404;
          point.http_4xx += metrics.http_4xx;
          point.http_5xx += metrics.http_5xx;
          point.heap_used_bytes += metrics.heap_used_bytes;
          point.process_cpu_usage += metrics.process_cpu_usage;
          if (host) {
            point.host_cpu_usage += metrics.host_cpu_usage;
            point.host_memory_used_bytes += metrics.host_memory_used_bytes;
            point.host_memory_total_bytes += metrics.host_memory_total_bytes;
            point.host_disk_used_bytes += metrics.host_disk_used_bytes;
            point.host_disk_total_bytes += metrics.host_disk_total_bytes;
            point.host_disk_usage += metrics.host_disk_usage;
          }
        }
        samples++;
        if (metrics.average_latency_seconds != null && metrics.requests > 0) {
          weightedLatency += metrics.average_latency_seconds * metrics.requests;
          latencyRequests += metrics.requests;
        }
      },
      finish() {
        flush();
        return points;
      }
    };
  }

  function timeline(config, now) {
    const random = mulberry32(config.seed);
    const noise = () => (random() + random() + random() - 1.5) * 2;
    const phase = config.pollSecond * 1000;
    const end = Math.floor((now.getTime() - phase) / POLL) * POLL + phase;
    const start = end - RANGES["90d"].duration;
    const restartPoll = end - config.restartHoursAgo * HOUR;
    const processStart = Number.isFinite(restartPoll) ? restartPoll - 13_000 : start - 6 * DAY;
    const incident = end - config.incidentHoursAgo * HOUR;
    const attentionStart = end - ATTENTION_WINDOW;
    let recentRequests = 0;
    let recentErrors = 0;
    const slowStarts = (config.slowHoursAgo || []).map((hours) =>
      end - Math.round(hours * HOUR / POLL) * POLL
    );
    const idleHeap = config.heapMiB;
    let heap = idleHeap;
    let heapFloor = idleHeap;
    let gcThreshold = config.gcMiB;
    let cpuLoad = 0;
    const nativePoints = [];
    const nativeStart = end - RANGES["1h"].duration;
    let restart = null;
    const rollups = Object.fromEntries(Object.entries(RANGES)
      .filter(([, settings]) => settings.bucket)
      .map(([range, { duration, bucket }]) =>
        [range, bucketSeries(end - duration, bucket, config.host)]));
    // Visit the longest range first so we can skip all shorter ranges together.
    const buckets = Object.values(rollups).sort((a, b) => a.start - b.start);
    const metrics = {};
    const localTime = new Date(start);
    let load = 0;
    let loadUntil = start;

    for (let time = start; time <= end; time += POLL) {
      const age = time - restartPoll;
      // Failed polls have no metric sample to add to the dashboard series.
      if (age === -2 * POLL || age === -POLL) continue;

      const warming = age >= 0 && age < 18 * MINUTE ? Math.exp(-age / (5 * MINUTE)) : 0;
      if (config.peakHour != null && time >= loadUntil) {
        localTime.setTime(time);
        load = localLoad(localTime, config.peakHour);
        loadUntil = Math.floor(time / MINUTE) * MINUTE + MINUTE;
      }
      const expected = (config.baseRequests + config.peakRequests * load) *
        (1 + 0.10 * noise()) * (1 - 0.75 * warming);
      const inAttentionWindow = config.recentErrorRate != null && time > attentionStart;
      let requests = Math.max(inAttentionWindow ? 5 : 0, Math.round(expected + Math.sqrt(expected) * noise()));
      if (inAttentionWindow && time === end) {
        // Complete the last group of five requests so the window has exactly 20% 5xx.
        requests += (5 - (recentRequests + requests) % 5) % 5;
      }
      cpuLoad += (requests / (config.baseRequests + config.peakRequests) - cpuLoad) * 0.23;

      let gc = false;
      if (config.gcMiB) {
        if (age === 0) {
          heap = idleHeap * 0.49;
          heapFloor = heap;
        } else {
          heapFloor = Math.min(idleHeap + 16, heapFloor + (heapFloor < idleHeap ? 0.65 : 0.0004));
          heap = Math.max(heapFloor, heap) + config.allocationMiB * (0.65 + 1.35 * load + 0.16 * noise());
          if (heap >= heapFloor + gcThreshold) {
            heap = heapFloor + 4 * random();
            gcThreshold = config.gcMiB * (0.8 + 0.4 * random());
            gc = true;
          }
        }
      } else {
        heap = idleHeap + 0.18 * noise();
      }

      const inIncident = time >= incident && time < incident + 5 * MINUTE;
      const http404 = requests > 0 && random() < config.probeChance ? 1 : 0;
      let http5xx = Math.min(requests - http404,
        inIncident ? 1 + Math.floor(random() * 3) : 0);
      if (inAttentionWindow) {
        recentRequests += requests;
        http5xx = Math.round(recentRequests * config.recentErrorRate) - recentErrors;
        recentErrors += http5xx;
      }
      const http4xx = requests > http404 + http5xx && random() < config.probeChance / 4 ? 1 : 0;

      const slow = slowStarts.some((start) => time >= start && time < start + 3 * MINUTE);
      metrics.requests = requests;
      metrics.http_404 = http404;
      metrics.http_4xx = http4xx;
      metrics.http_5xx = http5xx;
      metrics.average_latency_seconds = requests > 0 ? Math.max(1, config.latencyMs +
        5 * load + (3 + 14 / Math.sqrt(requests)) * noise() +
        37 * slow + 24 * inIncident + 55 * warming) / 1000 : null;
      metrics.heap_used_bytes = Math.round(heap * MIB);
      metrics.process_cpu_usage = Math.max(0.004, config.baseCPU + config.loadCPU * cpuLoad +
        0.013 * noise() + 0.032 * gc + 0.21 * warming);
      if (config.host) {
        const days = (time - start) / DAY;
        const disk = 38.52 + 0.068 * days - 0.08 * Math.floor(days / 4);
        metrics.host_cpu_usage = 0.086 + 0.013 * noise();
        metrics.host_memory_used_bytes = Math.round((0.9 + 0.00875 * noise()) * GIB);
        metrics.host_memory_total_bytes = 2 * GIB;
        metrics.host_disk_used_bytes = Math.round(disk * GIB);
        metrics.host_disk_total_bytes = 80 * GIB;
        metrics.host_disk_usage = metrics.host_disk_used_bytes / metrics.host_disk_total_bytes;
      }
      for (const bucket of buckets) {
        if (time < bucket.start) break;
        bucket.add(time, metrics);
      }

      if (age === 0) restart = new Date(time).toISOString();
      if (time >= nativeStart) {
        nativePoints.push({ request_start_ms: time - POLL, error_start_ms: time - POLL, timestamp: new Date(time).toISOString(), ...metrics });
      }
    }
    const attention = inWindowAttention();
    return { nativePoints, rollups, processStart, restart, attention };

    function inWindowAttention() {
      if (config.recentErrorRate == null) return null;
      return {
        target: config.type,
        conditions: [{
          check: "http_5xx_rate",
          start: new Date(attentionStart).toISOString(),
          end: new Date(end).toISOString(),
          rate: recentErrors / recentRequests,
          threshold: 0.10,
          requests: recentRequests,
          errors: recentErrors,
          covered_seconds: ATTENTION_WINDOW / 1000
        }]
      };
    }
  }

  function series(points, last, range) {
    const bucket = RANGES[range].bucket;
    return {
      points,
      bucket_ms: bucket,
      end: last.timestamp,
      current_host_disk: last.host_disk_usage == null ? null : {
        used_bytes: last.host_disk_used_bytes,
        total_bytes: last.host_disk_total_bytes,
        usage: last.host_disk_usage
      }
    };
  }

  function isInRange(timestamp, range, sessionNow) {
    const value = Date.parse(timestamp);
    const end = sessionNow.getTime();
    const { duration } = RANGES[range] || RANGES["24h"];
    return value >= end - duration && value <= end;
  }

  function eventsInRange(events, range, sessionNow) {
    return events.filter((event) => isInRange(event.timestamp, range, sessionNow));
  }

  function restartInRange(summary, range, sessionNow) {
    if (!summary || summary.latest_restart_status !== "found") return null;
    return isInRange(summary.latest_restart, range, sessionNow) ? summary.latest_restart : null;
  }

  // The selector and footer only need current health, independent of history.
  function targetInfo({ name, type, endpoint }) {
    return {
      metadata: { name, type, endpoint },
      status: { consecutive_poll_failures: 0, last_poll_error_summary: "" },
      latest: { status: "ok", result: { health_status: "UP" } }
    };
  }

  function fixture(config, now) {
    const target = targetInfo(config);
    const { nativePoints, rollups, processStart, restart, attention } = timeline(config, now);
    const last = nativePoints.at(-1);
    const ranges = Object.fromEntries(Object.keys(RANGES).map((range) =>
      [range, series(rollups[range]?.finish() ?? nativePoints, last, range)]
    ));
    const { timestamp, request_start_ms, error_start_ms, ...metrics } = last;
    const latest = {
      timestamp,
      status: target.latest.status,
      result: {
        ...metrics,
        ...target.latest.result,
        db_health_status: "UP",
        process_start_time: new Date(processStart).toISOString()
      }
    };
    const metadata = target.metadata;
    const monitor = {
      last_successful_poll_at: timestamp,
      last_poll_at: timestamp,
      ...target.status
    };
    return {
      summary: {
        selected_target: metadata,
        targets: [{ metadata, status: monitor, latest }],
        latest,
        latest_restart_status: restart ? "found" : "none",
        latest_restart: restart,
        monitor
      },
      series: ranges["24h"],
      ranges,
      attention,
      events: restart ? [{
        timestamp: restart,
        severity: "warning",
        type: "restart_detected",
        metric_key: "",
        message: "process.start.time changed"
      }] : []
    };
  }

  window.STATLITE_DEMO = { eventsInRange, fixture, restartInRange, targetInfo };
  window.STATLITE_DEMO_TARGETS = {};
}());
