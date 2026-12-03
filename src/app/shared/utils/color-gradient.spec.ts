import { contrastTextColor, interpolateSkillColor } from './color-gradient';

describe('color-gradient utilities', () => {
  it('returns exact low and high colors at endpoints 0 and 10', () => {
    const low = interpolateSkillColor(0, '#000000', '#ffffff');
    const mid = interpolateSkillColor(5, '#000000', '#ffffff');
    const high = interpolateSkillColor(10, '#000000', '#ffffff');

    expect(low.background).toBe('#000000');
    expect(mid.background).toBe('#808080');
    expect(high.background).toBe('#ffffff');
  });

  it('shifts the 50% transition point according to midpoint', () => {
    const shiftedEarly = interpolateSkillColor(2, '#000000', '#ffffff', 20);
    const shiftedLate = interpolateSkillColor(8, '#000000', '#ffffff', 80);

    expect(shiftedEarly.background).toBe('#808080');
    expect(shiftedLate.background).toBe('#808080');
    expect(interpolateSkillColor(1, '#000000', '#ffffff', 0).background).toBe('#ffffff');
    expect(interpolateSkillColor(9, '#000000', '#ffffff', 100).background).toBe('#000000');
  });

  it('picks readable text colors based on background luminance', () => {
    expect(contrastTextColor('#ffffff')).toBe('#0f172a');
    expect(contrastTextColor('#0f172a')).toBe('#ffffff');
  });
});
