"use client";

import { type CSSProperties, useState } from "react";
import styles from "./planet.module.css";
import { ageOn, weightOn } from "./sums";

const short = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 1 });

/** What the scales would show there, and how old you would be. */
export function YouThere({
  name,
  gravity,
  year,
}: {
  name: string;
  gravity: number;
  year: number;
}) {
  const [weight, setWeight] = useState(60);
  const [age, setAge] = useState(30);
  const years = ageOn(age, year);
  return (
    <div className={styles.sums}>
      <Slider
        label="Your weight on Earth"
        unit="kg"
        value={weight}
        from={10}
        to={150}
        onChange={setWeight}
        there={`On ${name} the scales would show`}
        answer={`${short.format(weightOn(weight, gravity))} kg`}
      />
      <Slider
        label="Your age"
        unit="years"
        value={age}
        from={1}
        to={100}
        onChange={setAge}
        there={`Counted in years of ${name} you are`}
        answer={years < 0.1 ? "under 0.1" : short.format(years)}
      />
    </div>
  );
}

function Slider({
  label,
  unit,
  value,
  from,
  to,
  onChange,
  there,
  answer,
}: {
  label: string;
  unit: string;
  value: number;
  from: number;
  to: number;
  onChange: (value: number) => void;
  there: string;
  answer: string;
}) {
  return (
    <div className={styles.sum}>
      <label>
        <span>
          {label}: <b>{`${value} ${unit}`}</b>
        </span>
        <input
          type="range"
          min={from}
          max={to}
          value={value}
          style={{ "--at": (value - from) / (to - from) } as CSSProperties}
          aria-valuetext={`${value} ${unit}`}
          onChange={(event) => onChange(event.target.valueAsNumber)}
        />
      </label>
      <p>
        {there} <output>{answer}</output>
      </p>
    </div>
  );
}
