import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { HeatmapControlsComponent } from './heatmap-controls.component';

describe('HeatmapControlsComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HeatmapControlsComponent],
    }).compileComponents();
  });

  function createConfiguredComponent() {
    const fixture = TestBed.createComponent(HeatmapControlsComponent);
    fixture.componentRef.setInput('viewMode', 'heatmap');
    fixture.componentRef.setInput('selectedGradientId', 'default');
    fixture.componentRef.setInput('lowColor', '#f1f5f9');
    fixture.componentRef.setInput('highColor', '#2563eb');
    fixture.detectChanges();
    return fixture;
  }

  it('computes 6 legend milestone steps with Max label for level 10', () => {
    const fixture = createConfiguredComponent();
    const steps = fixture.componentInstance.legendSteps();

    expect(steps.map((s) => s.value)).toEqual([0, 1, 4, 7, 9, 10]);
    expect(steps[0].label).toBe('None');
    expect(steps[5].label).toBe('Max');
  });

  it('detects when a custom saved preset is currently selected', () => {
    const fixture = createConfiguredComponent();
    fixture.componentRef.setInput('customPresets', [
      { id: 'custom-1', label: 'Ocean', lowColor: '#ffffff', highColor: '#0055ff' },
    ]);
    fixture.detectChanges();
    expect(fixture.componentInstance.isCustomSavedSelected()).toBe(false);

    fixture.componentRef.setInput('selectedGradientId', 'custom-1');
    fixture.detectChanges();
    expect(fixture.componentInstance.isCustomSavedSelected()).toBe(true);
  });

  it('marks presetNameControl touched and blocks savePreset when name is invalid', () => {
    const fixture = createConfiguredComponent();
    const saveSpy = vi.spyOn(fixture.componentInstance.savePreset, 'emit');

    fixture.componentInstance.presetNameControl.setValue('A');
    fixture.componentInstance.onSaveClick();

    expect(fixture.componentInstance.presetNameControl.touched).toBe(true);
    expect(saveSpy).not.toHaveBeenCalled();
  });

  it('emits trimmed preset name and resets input when preset name is valid', () => {
    const fixture = createConfiguredComponent();
    const saveSpy = vi.spyOn(fixture.componentInstance.savePreset, 'emit');

    fixture.componentInstance.presetNameControl.setValue('  Ocean Theme  ');
    fixture.componentInstance.onSaveClick();

    expect(saveSpy).toHaveBeenCalledWith('Ocean Theme');
    expect(fixture.componentInstance.presetNameControl.value).toBe('');
  });

  it('emits preset, color, midpoint, and badge toggle outputs on input changes', () => {
    const fixture = createConfiguredComponent();
    const presetSpy = vi.spyOn(fixture.componentInstance.presetChange, 'emit');
    const lowSpy = vi.spyOn(fixture.componentInstance.lowColorChange, 'emit');
    const highSpy = vi.spyOn(fixture.componentInstance.highColorChange, 'emit');
    const midSpy = vi.spyOn(fixture.componentInstance.midpointChange, 'emit');
    const badgesSpy = vi.spyOn(fixture.componentInstance.applyToBadgesChange, 'emit');

    fixture.componentInstance.onPresetSelect({
      target: { value: 'blue-orange' },
    } as unknown as Event);
    fixture.componentInstance.onLowInput({ target: { value: '#111111' } } as unknown as Event);
    fixture.componentInstance.onHighInput({ target: { value: '#222222' } } as unknown as Event);
    fixture.componentInstance.onMidpointInput({ target: { value: '65' } } as unknown as Event);
    fixture.componentInstance.onApplyToBadgesChange({
      target: { checked: true },
    } as unknown as Event);

    expect(presetSpy).toHaveBeenCalledWith('blue-orange');
    expect(lowSpy).toHaveBeenCalledWith('#111111');
    expect(highSpy).toHaveBeenCalledWith('#222222');
    expect(midSpy).toHaveBeenCalledWith(65);
    expect(badgesSpy).toHaveBeenCalledWith(true);
  });
});
