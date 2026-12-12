import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

const starter = readFileSync('src/game/starter.py', 'utf8');
const status = (page: Page) => page.getByRole('status');
const editor = (page: Page) => page.getByLabel('Python 代码编辑器');
async function replace(page: Page, text: string) {
  await editor(page).click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.insertText(text);
}
async function start(page: Page) {
  await page.getByRole('button', {name:'▶ 运行游戏'}).click();
  await expect(status(page)).toHaveText('游戏中',{timeout:30000});
}

test('real student code controls movement, collection, focus, pause and score', async ({page}) => {
  const exceptions: string[] = [];
  page.on('pageerror', err => exceptions.push(err.message));
  await page.goto('/');
  await page.getByRole('link',{name:/星星收集者/}).click();
  await expect(page.locator('canvas')).toBeVisible();
  await replace(page, starter.replace('狐狸','兔子').replace('scatter(5)','scatter(1)\nstars[0].x = 420\nstars[0].y = 192').replace('score += 10','score += 20'));
  await start(page);
  await page.keyboard.down('ArrowRight');
  await expect(page.getByLabel('游戏分数')).toHaveText('20');
  await page.keyboard.up('ArrowRight');
  await page.getByRole('button',{name:'暂停',exact:true}).click();
  await expect(status(page)).toHaveText('已暂停');
  const frozen = await page.getByLabel('剩余秒数').innerText();
  await page.waitForTimeout(1150);
  await expect(page.getByLabel('剩余秒数')).toHaveText(frozen);
  await page.getByRole('button',{name:'▶ 继续游戏'}).click();
  await page.keyboard.down('ArrowLeft');
  await expect(page.getByLabel('角色坐标')).toContainText('x 32　y 192');
  await page.keyboard.up('ArrowLeft');
  await editor(page).click();
  await expect(status(page)).toHaveText('已暂停');
  await page.keyboard.press('ArrowRight');
  await page.getByRole('button',{name:'停止'}).click();
  await expect(status(page)).toHaveText('已停止');
  await page.getByText('返回工作台').click();
  await expect(editor(page)).toContainText('import random');
  expect(exceptions).toEqual([]);
});

test('timer, error recovery, endless loop protection and restart',async ({page})=>{
  await page.goto('/#stars');
  await replace(page, starter.replace('seconds = 45','seconds = 2').replace('星星装满口袋啦！','成功！'));
  await start(page);
  await expect(page.getByText('成功！')).toBeVisible({timeout:6000});
  await expect(page.getByLabel('剩余秒数')).toHaveText('0');
  await page.getByRole('button',{name:'再玩一局'}).click();
  await expect(status(page)).toHaveText('游戏中',{timeout:30000});
  await page.getByRole('button',{name:'停止'}).click();
  await replace(page, 'if True');
  await page.getByText('▶ 运行游戏').click();
  await expect(page.getByRole('alert')).toContainText('第 1 行',{timeout:30000});
  await replace(page, starter.replace('global score','global score\n    while True: pass'));
  await start(page);
  await expect(page.getByRole('alert')).toContainText('运行时间过长',{timeout:7000});
  await page.getByText('版本记录',{exact:true}).click();
  await page.getByText('重新载入起始代码').click();
  await start(page);
  await expect(page.getByLabel('剩余秒数')).toHaveText('45');
});

test('all ten lessons link to starter code, self-check persists and import can be undone',async ({page})=>{
  await page.goto('/');
  await page.getByText('项目与题库',{exact:true}).click();
  await page.getByText('进入游戏创作室').click();
  for(let i=1;i<=10;i++){
    await page.getByRole('navigation',{name:'游戏任务'}).getByRole('button').nth(i-1).click();
    await page.getByText('定位代码 ↗').click();
    await expect(editor(page)).toBeFocused();
    expect(await page.evaluate(()=>window.getSelection()?.toString().length)).toBeGreaterThan(0);
    await page.getByText('提示 1 / 3').click();
    await expect(page.locator('.clues')).toBeVisible();
    await page.getByText('自查完成',{exact:true}).click();
  }
  await page.getByLabel('游戏名称').fill('云朵小兔');
  await page.reload();
  await expect(page.getByLabel('游戏名称')).toHaveValue('云朵小兔');
  await expect(page.getByText(/任务进度/)).toContainText('10 / 10');
  const download = page.waitForEvent('download');
  await page.getByText('导出 .py').click();
  expect((await download).suggestedFilename()).toBe('云朵小兔.py');
  await page.locator('input[type=file]').setInputFiles({name:'星星.py',mimeType:'text/plain',buffer:Buffer.from('print(42)')});
  await expect(editor(page)).toContainText('print(42)');
  await page.getByText('版本记录',{exact:true}).click();
  await page.getByRole('button',{name:'恢复',exact:true}).first().click();
  await expect(editor(page)).toContainText('animal("狐狸"');
});
