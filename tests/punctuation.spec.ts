import { expect, test, type Page } from '@playwright/test';

async function typeCode(page: Page, code: string) {
  await page.getByRole('textbox', { name: /代码编辑器/ }).click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.insertText(code);
}

test('Chinese parentheses on line 9 are explained without changing the Python source', async ({ page }) => {
  await page.goto('/');
  const code = [
    'import random', '', 'secret = random.randint(1, 50)', 'guess = 0', 'attempts = 0',
    'while guess != secret:', '    guess = int(input("你猜是多少？"))',
    '    attempts = attempts + 1', '    print（"这是第",attempts,"次猜测"）',
  ].join('\n');
  await typeCode(page, code);
  const banner = page.locator('.punctuation-hint');
  await expect(banner).toContainText('第 9 行用了中文括号「（」');
  await expect(page.locator('.cm-lintRange-warning')).toHaveText(['（','）']);
  await page.getByText('▶ 运行作品').click();
  await expect(page.getByRole('alert')).toContainText('第 9 行用了中文括号「（」', {timeout:30000});
  await expect(page.getByRole('alert')).toContainText('改成「(」');
  await expect(page.getByLabel('Python 代码编辑器')).toContainText('print（"这是第",attempts,"次猜测"）');
  await typeCode(page, 'print("你好，世界！")  # 注释（）\nprint("""第一个：\n第二个。""")');
  await expect(banner).toHaveCount(0);
  await page.getByText('▶ 运行作品').click();
  await expect(page.getByLabel('运行输出')).toContainText('你好，世界！', {timeout:30000});
});

test('C++ strings and comments are skipped, and the warning clears after a manual edit', async ({page}) => {
  await page.goto('/');
  await page.getByText('项目与题库',{exact:true}).click();
  await page.getByRole('article').filter({hasText:'星星图案工坊'}).getByText('C++ 开始').click();
  const code = '#include <iostream> // 说明，\n/* 注释：（） */\nint main() {\n  std::cout << "星星！" << R"(中文，)"；\n}';
  await typeCode(page, code);
  await expect(page.locator('.punctuation-hint')).toContainText('第 4 行用了中文标点「；」');
  await expect(page.locator('.cm-lintRange-warning')).toHaveText(['；']);
  await typeCode(page, code.replace('；',';'));
  await expect(page.locator('.punctuation-hint')).toHaveCount(0);
});

test('game editor distinguishes Python expression punctuation from dialogue', async ({page}) => {
  await page.goto('/#stars');
  await typeCode(page, 'def finish()：\n    return f"太棒了！得分，{score}"');
  await expect(page.locator('.cm-lintRange-warning')).toHaveText(['：']);
  await page.getByText('▶ 运行游戏').click();
  await expect(page.getByRole('alert')).toContainText('第 1 行用了中文标点「：」', {timeout:30000});
  await typeCode(page, 'print(“你好”)');
  await expect(page.locator('.cm-lintRange-warning')).toHaveText(['“','”']);
});
