#!/usr/bin/env python3.15
"""Offline package contract tests. Only synthetic executable/data stubs; no listeners."""
lazy import json
lazy import os
lazy from pathlib import Path
lazy import select
lazy import shutil
lazy import subprocess
lazy import tempfile
lazy import unittest
lazy from docker_context_fixture import capture_context

ROOT = Path(__file__).resolve().parents[1]

class Packaging(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(prefix="bll offline ' ")
        self.root = Path(self.tmp.name)
        self.binary = self.root / 'synthetic server'
        self.binary.write_text("#!/usr/bin/env python3.15\n" + r"""
import json,os,signal,sys
if os.environ.get('STUB_SIGNAL'):
    signal.signal(signal.SIGTERM, lambda *_: sys.exit(23))
    print('READY',flush=True)
    signal.pause()
else:
    print(json.dumps({'argv':sys.argv[1:],'models':os.getenv('MODELS_DIR'),'cwd':os.getcwd()}))
    sys.exit(int(os.getenv('STUB_EXIT','0')))
""")
        self.binary.chmod(0o700)
        self.env = {k:v for k,v in os.environ.items() if not k.startswith(('BLL_','WDP_','RUVIEW_','STUB_','MMWAVE_')) and k != 'MODELS_DIR'}
        for var,folder in [('BLL_DATA_DIR','run one'),('BLL_CAD_PROFILE_DIR','persistent profiles'),('MODELS_DIR','models')]:
            p=self.root/folder;p.mkdir();self.env[var]=str(p)
        (Path(self.env['BLL_CAD_PROFILE_DIR'])/'observatory-experiments.sqlite3').write_text('synthetic marker, not SQLite')
        self.env.update(WDP_RUFIELD_SIGNING_SEED='0'*64,RUVIEW_API_TOKEN='offline-stub-only',BLL_SOURCE='simulated')
        self.prefix=self.root/'prefix one'
        self.stage(self.prefix)

    def tearDown(self):
        self.tmp.cleanup()

    def stage(self,prefix):
        subprocess.run(['sh',str(ROOT/'packaging/bll/stage.sh'),str(prefix),str(self.binary)],env=self.env,check=True,capture_output=True,text=True)

    def run_package(self,*args,env=None,prefix=None):
        return subprocess.run([str((prefix or self.prefix)/'bin/bll-sensing-server'),*args],env=env or self.env,capture_output=True,text=True)

    def test_assets_and_help_without_credentials(self):
        p=self.run_package('--help',env={'PATH':os.environ['PATH']})
        self.assertEqual(p.returncode,0,p.stderr)
        self.assertEqual(json.loads(p.stdout)['argv'],['--help'])
        for f in ['index.html','observatory.html','pose-fusion.html','viz.html','fonts/DepartureMono-Regular.woff2','services/experiment.service.js','sw.js']:
            self.assertEqual((self.prefix/'libexec/bll-sensing-server/ui'/f).read_bytes(),(ROOT/'ui'/f).read_bytes())
        for f in (ROOT/'ui').rglob('*'):
            if f.is_file():
                staged=self.prefix/'libexec/bll-sensing-server/ui'/f.relative_to(ROOT/'ui')
                self.assertEqual(f.read_bytes(),staged.read_bytes())
                self.assertTrue(staged.stat().st_mode & 0o004)

    def test_argv_spaces_and_exit(self):
        self.env['STUB_EXIT']='37'
        p=self.run_package('--load-rvf',str(self.root/'model with spaces.rvf'))
        self.assertEqual(p.returncode,37,p.stderr)
        args=json.loads(p.stdout)['argv']
        for flag,val in [('--data-dir',self.env['BLL_DATA_DIR']),('--cad-profile-dir',self.env['BLL_CAD_PROFILE_DIR']),('--source','simulated'),('--bind-addr','127.0.0.1'),('--http-port','8080'),('--ws-port','8765'),('--server-control-port','0'),('--load-rvf',str(self.root/'model with spaces.rvf'))]:
            self.assertEqual(args[args.index(flag)+1],val)
        self.assertEqual(json.loads(p.stdout)['models'],self.env['MODELS_DIR'])
        self.assertEqual(args.count('--data-dir'),1)
        self.assertEqual(Path(json.loads(p.stdout)['cwd']),Path(self.env['BLL_DATA_DIR']).resolve())

    def test_fail_closed_configuration(self):
        for key in ['WDP_RUFIELD_SIGNING_SEED','RUVIEW_API_TOKEN','BLL_SOURCE','BLL_DATA_DIR','BLL_CAD_PROFILE_DIR','MODELS_DIR']:
            with self.subTest(key=key):
                env=self.env.copy();env.pop(key)
                p=self.run_package(env=env)
                self.assertEqual(p.returncode,78,p.stderr)
        for key,value in [('BLL_SOURCE','auto'),('BLL_SOURCE','wifi'),('WDP_RUFIELD_SIGNING_SEED','g'*64),('WDP_RUFIELD_SIGNING_SEED','0'*63),('BLL_DATA_DIR','relative'),('BLL_CAD_PROFILE_DIR',self.env['BLL_DATA_DIR'])]:
            env=self.env.copy();env[key]=value
            self.assertEqual(self.run_package(env=env).returncode,78)
        alias=self.root/'catalog alias';alias.symlink_to(self.env['BLL_CAD_PROFILE_DIR'],target_is_directory=True)
        env=self.env.copy();env['BLL_DATA_DIR']=str(alias)
        self.assertEqual(self.run_package(env=env).returncode,78)
        for arg in ['--source=auto','--cad-profile-dir','--server-control-port=8090']:
            self.assertEqual(self.run_package(arg).returncode,78)
        (Path(self.env['BLL_CAD_PROFILE_DIR'])/'observatory-experiments.sqlite3').unlink()
        self.assertEqual(self.run_package().returncode,78)

    def test_bind_and_ports_explicit(self):
        self.env.update(BLL_BIND_ADDR='0.0.0.0',BLL_HTTP_PORT='18080',BLL_WS_PORT='18765')
        args=json.loads(self.run_package('--rx-session-only').stdout)['argv']
        for flag,value in [('--bind-addr','0.0.0.0'),('--http-port','18080'),('--ws-port','18765')]:
            self.assertEqual(args[args.index(flag)+1],value)
        self.assertIn('--rx-session-only',args)

    def test_signal_exec(self):
        self.env['STUB_SIGNAL']='1'
        p=subprocess.Popen([str(self.prefix/'bin/bll-sensing-server')],env=self.env,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
        try:
            self.assertTrue(select.select([p.stdout],[],[],5)[0],'stub did not become ready')
            self.assertEqual(p.stdout.readline().strip(),'READY')
            p.terminate()
            self.assertEqual(p.wait(timeout=5),23)
        finally:
            if p.poll() is None:p.kill();p.wait()
            p.stdout.close();p.stderr.close()

    def test_upgrade_and_remove_preserve_external_markers(self):
        markers=[]
        for key in ['BLL_DATA_DIR','BLL_CAD_PROFILE_DIR','MODELS_DIR']:
            p=Path(self.env[key])/'keep marker';p.write_text('unchanged');markers.append(p)
        for _ in range(2):self.assertEqual(self.run_package().returncode,0)
        p2=self.root/'prefix two';self.stage(p2)
        self.assertEqual(self.run_package(prefix=p2).returncode,0)
        duplicate=subprocess.run(['sh',str(ROOT/'packaging/bll/stage.sh'),str(p2),str(self.binary)],env=self.env,capture_output=True)
        self.assertEqual(duplicate.returncode,73)
        shutil.rmtree(self.prefix);shutil.rmtree(p2)
        for p in markers:self.assertEqual(p.read_text(),'unchanged')

    def test_sources_match_docker_and_homebrew(self):
        import hashlib
        import tarfile
        manifest = ROOT / 'packaging/bll/INPUTS.sha256'
        meta = json.loads((ROOT / 'packaging/bll/SOURCE.json').read_text())
        self.assertEqual(hashlib.sha256(manifest.read_bytes()).hexdigest(), meta['source_id'])
        inputs = {line.split('  ', 1)[1] for line in manifest.read_text().splitlines()}
        inputs.update({'packaging/bll/SOURCE.json', 'packaging/bll/INPUTS.sha256'})
        rules = (ROOT / 'docker/Dockerfile.bll.dockerignore').read_text().splitlines()
        self.assertEqual({line[1:] for line in rules if line.startswith('!')},
                         inputs | {'docker/Dockerfile.bll'})
        out = self.root / 'sources.tar'
        import sys
        command = [sys.executable, str(ROOT / 'packaging/bll/source.py'), str(out)]
        subprocess.run(command, check=True, capture_output=True)
        self.assertNotEqual(subprocess.run(command, capture_output=True).returncode, 0)
        with tarfile.open(out) as archive:
            self.assertEqual(set(archive.getnames()), {'bll-sensing-server/' + f for f in inputs})
        formula = (ROOT / 'packaging/homebrew/bll-sensing-server.rb').read_text()
        self.assertIn('sha256 "' + hashlib.sha256(out.read_bytes()).hexdigest() + '"', formula)
        self.assertIn(meta['source_id'][:16], formula)

    def test_docker_exact_context_allowlist(self):
        rules=(ROOT/'docker/Dockerfile.bll.dockerignore').read_text()
        files={x[1:] for x in rules.splitlines() if x.startswith('!')}
        self.assertTrue(all(not x.endswith('/') for x in files))
        context=self.root/'context';context.mkdir()
        for rel in files:
            p=context/rel;p.parent.mkdir(parents=True,exist_ok=True)
            p.write_text('synthetic public fixture')
        (context/'docker/Dockerfile.bll').write_text('FROM scratch\n')
        sentinels=['.env.production','ui/.env.private','ui/token.json','ui/session.log',
                   'ui/services/local.pem','ui/tests/fixtures/private.json',
                   'v2/private/key.pem','v2/target/cache.bin',
                   'vendor/rufield/.env.local','device-backup.bin','records/raw.jsonl']
        for rel in sentinels:
            p=context/rel;p.parent.mkdir(parents=True,exist_ok=True);p.write_text('synthetic private sentinel')
        (context/'.dockerignore').write_text(rules)
        actual=capture_context(context)
        self.assertEqual(actual,files|{'.dockerignore'})
        self.assertTrue(actual.isdisjoint(sentinels))
        for f in (ROOT/'ui').rglob('*'):
            if f.is_file():self.assertIn(f.relative_to(ROOT).as_posix(),actual)
        self.assertIn('vendor/rufield/crates/rufield-core/Cargo.toml',actual)
        self.assertIn('v2/crates/worldgraph/wifi-densepose-worldgraph/Cargo.toml',actual)
        # Mutation control: this is the original P1 mechanism, not a fake matcher.
        (context/'.dockerignore').write_text(rules.replace('**\n','**\n!ui/\n',1))
        broken=capture_context(context)
        self.assertIn('ui/.env.private',broken)
        self.assertIn('ui/services/local.pem',broken)

if __name__=='__main__':unittest.main(verbosity=2)
