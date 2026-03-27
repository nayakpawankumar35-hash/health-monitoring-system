function getNumericBpParts(bp) {
  const [systolic, diastolic] = String(bp || "")
    .split("/")
    .map((value) => Number(value));

  return {
    systolic: Number.isFinite(systolic) ? systolic : null,
    diastolic: Number.isFinite(diastolic) ? diastolic : null,
  };
}

function round(value) {
  return Number.isFinite(value) ? Math.round(value * 10) / 10 : null;
}

function average(values) {
  if (!values.length) {
    return null;
  }

  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function getTrend(current, previous, unit) {
  if (!Number.isFinite(current) || !Number.isFinite(previous)) {
    return `${unit} trend unavailable`;
  }

  const delta = round(current - previous);
  if (delta === 0) {
    return `${unit} stable`;
  }

  return delta > 0 ? `${unit} rising by ${delta}` : `${unit} dropping by ${Math.abs(delta)}`;
}

function analyzeHealthRecords(records) {
  const normalized = Array.isArray(records) ? records.filter(Boolean) : [];
  const latest = normalized[0] || null;
  const window = normalized.slice(0, 5);

  const heartRates = window.map((record) => Number(record.heartRate)).filter(Number.isFinite);
  const oxygenValues = window.map((record) => Number(record.oxygen)).filter(Number.isFinite);
  const bpValues = window.map((record) => getNumericBpParts(record.bp));
  const systolicValues = bpValues.map((value) => value.systolic).filter(Number.isFinite);
  const diastolicValues = bpValues.map((value) => value.diastolic).filter(Number.isFinite);

  const currentBp = latest ? getNumericBpParts(latest.bp) : { systolic: null, diastolic: null };
  const previous = normalized[1] || null;
  const previousBp = previous ? getNumericBpParts(previous.bp) : { systolic: null, diastolic: null };

  const riskLevel = latest && latest.alert ? latest.alert.level : "normal";

  let recommendation = "Vitals are stable. Keep monitoring in real time.";
  if (riskLevel === "critical") {
    recommendation =
      "Immediate medical follow-up is recommended. Review oxygen and emergency readiness now.";
  } else if (riskLevel === "alert") {
    recommendation =
      "Heart rate is outside the safe range. Recheck readings and notify the care team.";
  } else if (riskLevel === "warning") {
    recommendation =
      "Blood pressure trend needs attention. Continue close observation and review medications.";
  }

  return {
    latestTimestamp: latest ? latest.createdAt : null,
    totalSamples: normalized.length,
    riskLevel,
    recommendation,
    averages: {
      heartRate: round(average(heartRates)),
      oxygen: round(average(oxygenValues)),
      systolic: round(average(systolicValues)),
      diastolic: round(average(diastolicValues)),
    },
    latestReading: latest
      ? {
          heartRate: latest.heartRate,
          oxygen: latest.oxygen,
          systolic: currentBp.systolic,
          diastolic: currentBp.diastolic,
          bp: latest.bp,
        }
      : null,
    trends: {
      heartRate: latest ? getTrend(latest.heartRate, previous ? previous.heartRate : null, "Heart rate") : "No readings yet",
      oxygen: latest ? getTrend(latest.oxygen, previous ? previous.oxygen : null, "Oxygen") : "No readings yet",
      systolic: latest
        ? getTrend(currentBp.systolic, previousBp.systolic, "Systolic BP")
        : "No readings yet",
    },
  };
}

module.exports = { analyzeHealthRecords };
