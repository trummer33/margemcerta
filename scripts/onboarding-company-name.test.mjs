import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import vm from 'node:vm';
const module={exports:{}};
vm.runInThisContext('(function(module,exports){'+ts.transpileModule(readFileSync('src/lib/company-name.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText+'\n})')(module,module.exports);
const {validateCompanyName}=module.exports;
test('nome vazio ou somente espaços não passa',()=>{
 for(const name of ['', '  ', '\n\t'])assert.match(validateCompanyName(name),/Informe o nome/);
});
test('nome curto ou longo é inválido, nome real é aceito',()=>{
 assert.ok(validateCompanyName('A'));assert.ok(validateCompanyName('A'.repeat(101)));
 assert.equal(validateCompanyName('  Loja da Ana  '),null);
 assert.equal(validateCompanyName('ÁB'),null);
});
test('onboarding valida antes do passo dois e não inventa nome',()=>{
 const code=readFileSync('src/components/OnboardingModal.tsx','utf8');
 assert.match(code,/const handleContinue=\(\)=>\{[\s\S]*?validateCompanyName\(companyName\)[\s\S]*?if\(error\)[\s\S]*?return;[\s\S]*?setStep\(2\)/);
 assert.match(code,/onClick=\{handleContinue\}/);
 assert.match(code,/name: companyName.trim\(\)/);
 assert.doesNotMatch(code,/name: companyName.trim\(\) \|\|/);
 assert.match(code,/role="alert"/);
});
