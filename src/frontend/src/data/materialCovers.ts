import probabilityBoard from "../assets/demo-covers/probability-board.jpg";
import probabilityExam from "../assets/demo-covers/probability-exam.jpg";
import prototypeTools from "../assets/demo-covers/prototype-tools.jpg";
import type { Material } from "../types/domain";

const demoCovers: Partial<Record<string, { src: string; alt: string; kind: string }>> =
  {
    "material-probability-note": {
      src: probabilityBoard,
      alt: "全概率公式与条件概率公式的板书示意",
      kind: "photo",
    },
    "material-exam": {
      src: probabilityExam,
      alt: "概率论与数理统计期末试卷的首页示意",
      kind: "document",
    },
    "material-prototype-tools": {
      src: prototypeTools,
      alt: "人机交互课堂记录的原型工具板书",
      kind: "portrait",
    },
  };

export function materialCover(material: Material) {
  return demoCovers[material.id];
}

export function materialPreviewHeading(material: Material): string {
  // The old sample heading may still be present in saved demo data.
  return material.id === "material-report" && material.preview.heading === "11"
    ? "第 11 周"
    : material.preview.heading;
}
